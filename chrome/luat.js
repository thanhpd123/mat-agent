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
    { loai: 'daiDo', muc: 'do', thu: (s, c) => s.token > c.daiDo &&
      `Hội thoại ~${k(s.token)} token. Mỗi tin mới, AI đọc lại cả hội thoại: tốn lượt dùng nhanh, dễ quên/lẫn ý đầu. Nhờ AI tóm tắt các ý đã chốt, mở chat mới và dán bản tóm tắt.` },
    { loai: 'daiVang', muc: 'vang', thu: (s, c) => s.token > c.daiVang && s.token <= c.daiDo &&
      `Hội thoại ~${k(s.token)} token. Đổi chủ đề thì mở chat mới (lịch sử dài tốn lượt dùng).` +
      (s.site.ten === 'Gemini' ? ' Gemini không đăng ký gói chỉ nhớ ~32k token, AI Plus 128k.' : '') },
    { loai: 'tin', muc: 'vang', thu: (s, c) => s.hoi > c.tin &&
      `${s.hoi} lượt hỏi trong 1 chat. Mỗi việc nên 1 chat riêng; việc cũ cần giữ thì tóm tắt rồi sang chat mới.` },
    { loai: 'tep', muc: 'vang', thu: (s, c) => s.tep >= c.tep &&
      `${s.tep} tệp/ảnh đính kèm, nằm lại trong hội thoại và được đọc lại mỗi tin. Chỉ gửi phần cần; tài liệu dùng nhiều lần thì cho vào ${s.site.kho}.` },
    { loai: 'dan', muc: 'vang', songTrenTrang: true, thu: (s, c) => s.dan > c.dan &&
      `Ô nhập đang có ~${k(s.dan)} token. Chỉ dán đoạn liên quan (log thì lấy phần lỗi cuối), tài liệu dài thì đính kèm tệp.` },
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
    const so = s.loiDoc ? 'không đọc được tin nào' : `≈${s.token} token · ${s.hoi} hỏi · ${s.dap} đáp · ${s.tep} tệp`;
    const body = [
      `**Trang:** ${s.ten}`,
      `**Tiện ích đọc được:** ${so}`,
      `**Selector đang dùng:** hỏi \`${s.sel.hoi || '—'}\` · đáp \`${s.sel.dap || '—'}\` · tệp \`${s.sel.tep || '—'}\``,
      `**Phiên bản tiện ích:** ${ban}`,
      `**Trình duyệt:** ${trinhDuyet}`,
      '',
      '**Thực tế trên trang là bao nhiêu / sai chỗ nào?** (đừng dán nội dung chat)',
      '',
    ].join('\n');
    const q = new URLSearchParams({ title: `Đọc sai trang ${s.ten}`, labels: 'doc-sai-trang', body });
    return `${REPO}/issues/new?${q}`;
  }

  const api = { MAC_DINH, LUAT, uocToken, danhGia, k, linkBaoLoi };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.MatLuat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
