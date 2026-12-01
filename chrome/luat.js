// Mắt Agent cho chat web: ước lượng token + luật cảnh báo.
// Dùng chung cho content script (trang chat) và bài thử Node (thu.js). Không gửi gì ra ngoài.
// Lời khuyên lấy từ docs/dung-ai-dung-cach.md mục 8 (trợ giúp chính thức của Google, OpenAI, Anthropic).
(function (g) {
  'use strict';
  const MAC_DINH = {
    bao: true,        // thông báo màn hình (chrome.notifications), mỗi loại 1 lần/hội thoại
    huyHieu: true,    // nút nhỏ góc phải trang chat
    daiVang: 40000,   // hội thoại dài hơn bấy nhiêu token (ước lượng): nên mở chat mới khi đổi chủ đề
    daiDo: 100000,    // rất dài: tóm tắt sang chat mới
    tin: 30,          // số lượt hỏi trong 1 chat
    tep: 5,           // số tệp/ảnh đính kèm trong hội thoại
    dan: 4000,        // ô nhập đang chứa hơn bấy nhiêu token (dán quá dài). Chỉ hiện trên trang, không thông báo
  };

  // Chuỗi giao diện: chrome.i18n (thư mục _locales/, theo ngôn ngữ trình duyệt). Chạy trong Node (bài thử) thì tự đọc _locales/:
  // MAT_AGENT_LANG, LC_ALL, LC_MESSAGES, LANG (bắt đầu bằng "vi" → tiếng Việt, còn lại → tiếng Anh; không có → tiếng Việt).
  let bangNode = null;
  function docBang() {
    if (bangNode) return bangNode;
    const e = (typeof process !== 'undefined' && process.env) || {};
    const v = [e.MAT_AGENT_LANG, e.LC_ALL, e.LC_MESSAGES, e.LANG].find((x) => x && !/^(c|posix)(\.|$)/i.test(x));
    const lg = v && !/^vi/i.test(v) ? 'en' : 'vi';
    try { bangNode = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '_locales', lg, 'messages.json'), 'utf8')); }
    catch { bangNode = {}; }
    return bangNode;
  }
  function M(key, ...a) {
    a = a.map(String);
    try {
      const m = g.chrome && g.chrome.i18n && g.chrome.i18n.getMessage && g.chrome.i18n.getMessage(key, a);
      if (m) return m;
    } catch {}
    if (typeof module === 'undefined' || !module.exports) return key;
    const e = docBang()[key];
    if (!e || e.message === undefined) return key;
    // Giống chrome.i18n: $ten$ → nội dung placeholders (ở đây là $1..$9), rồi $1..$9 → tham số.
    const ph = e.placeholders || {};
    return e.message.replace(/\$(\w+)\$/g, (_, n) => (ph[n.toLowerCase()] || { content: '' }).content).replace(/\$(\d)/g, (_, d) => a[d - 1] ?? '');
  }

  const k = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);

  // ≈ token. Tiếng Anh ~4 ký tự/token; chữ có dấu (tiếng Việt…) tách nhiều token hơn → ký tự ngoài ASCII tính gấp đôi.
  function uocToken(s) {
    if (!s) return 0;
    let na = 0;
    for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 127) na++;
    return Math.round((s.length + na) / 4);
  }

  // s = { site, token, hoi, dap, tep, dan }. site = { ten, kho } (kho: "Project", "Gem"…)
  const LUAT = [
    { loai: 'daiDo', muc: 'do', thu: (s, c) => s.token > c.daiDo && M('ruleDaiDo', k(s.token)) },
    { loai: 'daiVang', muc: 'vang', thu: (s, c) => s.token > c.daiVang && s.token <= c.daiDo &&
      M('ruleDaiVang', k(s.token)) + (s.site.ten === 'Gemini' ? M('ruleGemini') : '') },
    { loai: 'tin', muc: 'vang', thu: (s, c) => s.hoi > c.tin && M('ruleTin', s.hoi) },
    { loai: 'tep', muc: 'vang', thu: (s, c) => s.tep >= c.tep && M('ruleTep', s.tep, s.site.kho) },
    { loai: 'dan', muc: 'vang', songTrenTrang: true, thu: (s, c) => s.dan > c.dan && M('ruleDan', k(s.dan)) },
  ];

  function danhGia(s, c) {
    const out = [];
    for (const r of LUAT) { const t = r.thu(s, c); if (t) out.push({ loai: r.loai, muc: r.muc, chu: t, songTrenTrang: !!r.songTrenTrang }); }
    return out;
  }

  // Link mở Issue soạn sẵn khi trang đọc sai. CHỈ gồm tên trang, số đếm, selector, phiên bản:
  // không có chữ trong chat, không có đường dẫn hội thoại.
  const REPO = 'https://github.com/thanhpd123/mat-agent';
  function linkBaoLoi(s, ban, trinhDuyet) {
    const so = s.loiDoc ? M('issueNone') : M('issueCounts', s.token, s.hoi, s.dap, s.tep);
    const body = M('issueBody', s.ten, so, s.sel.hoi || '—', s.sel.dap || '—', s.sel.tep || '—', ban, trinhDuyet);
    const q = new URLSearchParams({ title: M('issueTitle', s.ten), labels: 'doc-sai-trang', body });
    return `${REPO}/issues/new?${q}`;
  }

  const api = { MAC_DINH, LUAT, uocToken, danhGia, k, linkBaoLoi, M };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.MatLuat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
