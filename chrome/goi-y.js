// Mắt Agent cho chat web: gợi ý như khi chat trong CLI. Logic thuần (không đụng DOM) để thử được bằng Node.
//  - Lệnh "/" : gõ /tên → menu câu lệnh mẫu, chọn là ĐIỀN vào ô nhập (không gửi).
//  - Nhắc khi gõ: dán log dài, câu mơ hồ, nhiều câu hỏi trong 1 tin, đổi chủ đề khi chat đã dài.
//  - Chip gợi ý câu hỏi tiếp: ưu tiên dòng "» câu 1 | câu 2 | câu 3" do chính AI của trang viết cuối câu trả lời
//    (người dùng dán CAU_DAN vào cài đặt của trang, AI hiểu cả hội thoại nên gợi ý sát). Không có dòng đó thì
//    đọc cấu trúc câu trả lời cuối (có code, có các bước, có bảng, dài…) theo luật.
// Câu lệnh mẫu theo NGÔN NGỮ CỦA HỘI THOẠI (đoanNgonNgu), chữ giao diện theo chrome.i18n (MatLuat.M).
(function (g) {
  'use strict';
  const L = g.MatLuat || (typeof require === 'function' ? require('./luat.js') : null);
  const M = (...a) => L.M(...a);

  // ---- Câu dặn cho "gợi ý thông minh" ----
  // Người dùng dán 1 lần vào cài đặt của trang (Claude: Settings → Profile; ChatGPT: Personalization; Gemini: Saved info),
  // hoặc gửi trong 1 chat bằng lệnh /goiy (Gemini hay bỏ qua Saved info). AI viết thêm dòng "» a | b | c" cuối mỗi câu trả lời.
  // Viết "như chính tôi gõ" để điền vào là gửi được ngay; câu 1/2/3 có vai trò riêng để 3 gợi ý không na ná nhau;
  // AI vừa hỏi lại thì 3 câu là các cách trả lời (vd "Dùng Vitest", "Dùng Jest").
  const CAU_DAN = {
    vi: 'Cuối mỗi câu trả lời, cách 1 dòng trống, thêm đúng 1 dòng bắt đầu bằng » gồm 3 tin nhắn tôi có thể gửi tiếp cho bạn, ngăn nhau bằng " | ". Viết như chính tôi gõ (ngắn, dưới 15 từ, cùng ngôn ngữ tôi đang dùng), cụ thể theo đúng nội dung vừa nói (nêu tên hàm, bước, lựa chọn…), không chung chung. Câu 1: bước tiếp theo nên làm nhất; câu 2: đào sâu hoặc kiểm tra lại điều vừa nói; câu 3: một hướng khác đáng cân nhắc. Nếu bạn vừa hỏi tôi, 3 câu là các cách tôi có thể trả lời. Không đặt dòng đó trong khối code, không giải thích nó.',
    en: 'At the end of every reply, after a blank line, add exactly one line starting with » containing 3 messages I might send you next, separated by " | ". Write them as I would type them (short, under 15 words, in the language I am using) and specific to what was just said (name the function, step, option…), never generic. Message 1: the most useful next step; message 2: dig deeper into or double-check what was just said; message 3: another direction worth considering. If you just asked me something, the 3 messages are my possible answers. Never put that line in a code block and never explain it.',
  };
  const DAN_TRONG_CHAT = { vi: 'Từ giờ trong cuộc trò chuyện này: ', en: 'From now on in this conversation: ' };

  // ---- Lệnh mẫu ----
  // ten: gõ sau "/" (vi), en: tên tiếng Anh (gõ được cả hai). tomTat: AI trả lời xong thì hiện chip "Mở chat mới với bản tóm tắt".
  const LENH = [
    { ten: 'tomtat', en: 'summary', tomTat: true,
      vi: { mo: 'Tóm tắt để mở chat mới', chu: 'Tóm tắt cuộc trò chuyện này để mình mở chat mới và làm tiếp. Gồm: mục tiêu; những gì đã chốt (kèm lý do ngắn); việc đã làm; việc còn dở và bước tiếp theo; chi tiết phải giữ nguyên (tên file, lệnh, số liệu, đường dẫn). Viết gọn bằng gạch đầu dòng, không giải thích thêm.' },
      enT: { mo: 'Summarize to continue in a new chat', chu: 'Summarize this conversation so I can continue in a new chat. Include: the goal; decisions made (with a short reason); what has been done; what is left and the next step; details that must be kept exactly (file names, commands, numbers, paths). Use short bullet points, no extra explanation.' } },
    { ten: 'ngangon', en: 'short',
      vi: { mo: 'Trả lời ngắn gọn', chu: 'Trả lời ngắn gọn: tối đa 5 gạch đầu dòng, bỏ phần mở đầu và kết luận.' },
      enT: { mo: 'Short answer', chu: 'Answer briefly: at most 5 bullet points, no intro or conclusion.' } },
    { ten: 'tungbuoc', en: 'steps',
      vi: { mo: 'Hướng dẫn từng bước', chu: 'Hướng dẫn từng bước, đánh số. Mỗi bước nói rõ làm gì và cách kiểm tra là đã đúng.' },
      enT: { mo: 'Step by step', chu: 'Give numbered step-by-step instructions. For each step, say what to do and how to check it worked.' } },
    { ten: 'phanbien', en: 'critique',
      vi: { mo: 'Phản biện câu trả lời vừa rồi', chu: 'Hãy phản biện câu trả lời vừa rồi: chỉ ra chỗ có thể sai, giả định chưa chắc, rủi ro và trường hợp bị bỏ sót. Nói thẳng, không khen.' },
      enT: { mo: 'Critique the last answer', chu: 'Critique your last answer: point out what may be wrong, uncertain assumptions, risks and missed cases. Be direct, no praise.' } },
    { ten: 'test', en: 'test',
      vi: { mo: 'Viết test cho code trên', chu: 'Viết test cho đoạn code trên: trường hợp bình thường, trường hợp biên và trường hợp lỗi. Dùng thư viện test dự án đang dùng; chưa rõ thì hỏi mình trước.' },
      enT: { mo: 'Write tests for the code above', chu: 'Write tests for the code above: normal cases, edge cases and error cases. Use the test framework the project already uses; if unsure, ask me first.' } },
    { ten: 'giaithich', en: 'explain',
      vi: { mo: 'Giải thích dễ hiểu', chu: 'Giải thích dễ hiểu như cho người mới: ý chính trước, chi tiết sau, kèm 1 ví dụ.' },
      enT: { mo: 'Explain simply', chu: 'Explain this simply, as for a beginner: main idea first, then details, with one example.' } },
    { ten: 'dich', en: 'translate',
      vi: { mo: 'Dịch sang tiếng Anh', chu: 'Dịch đoạn sau sang tiếng Anh, giữ nguyên định dạng và thuật ngữ kỹ thuật:\n' },
      enT: { mo: 'Translate to Vietnamese', chu: 'Translate the following into Vietnamese, keeping the formatting and technical terms:\n' } },
    // Bật gợi ý thông minh cho riêng chat này (trang chưa dán câu dặn vào cài đặt, hoặc AI bỏ qua cài đặt như Gemini). Gõ câu hỏi ngay sau.
    { ten: 'goiy', en: 'suggest',
      vi: { mo: 'Bật gợi ý câu hỏi tiếp trong chat này', chu: DAN_TRONG_CHAT.vi + CAU_DAN.vi.replace(/^C/, 'c') + '\n\n' },
      enT: { mo: 'Turn on follow-up suggestions in this chat', chu: DAN_TRONG_CHAT.en + CAU_DAN.en.replace(/^A/, 'a') + '\n\n' } },
  ];

  const TEN_HOP_LE = /^[\p{L}\p{N}_-]{1,24}$/u;
  // Gộp lệnh sẵn + lệnh người dùng (trang Tuỳ chọn). Lệnh người dùng trùng tên thì thay lệnh sẵn. Lệnh người dùng 1 ngôn ngữ.
  function dsLenh(rieng) {
    const out = LENH.map((l) => ({ ...l }));
    for (const r of Array.isArray(rieng) ? rieng.slice(0, 30) : []) {
      if (!r || !TEN_HOP_LE.test(r.ten || '') || !String(r.chu || '').trim()) continue;
      const ten = r.ten.toLowerCase();
      const moi = { ten, en: ten, rieng: true, vi: { mo: String(r.mo || '').slice(0, 80), chu: String(r.chu).slice(0, 4000) } };
      moi.enT = moi.vi;
      const i = out.findIndex((l) => l.ten === ten || l.en === ten);
      if (i >= 0) out[i] = moi; else out.push(moi);
    }
    return out;
  }
  const noiDung = (l, ng) => (ng === 'en' ? l.enT : l.vi) || l.vi;

  // Ô nhập chỉ có "/chữ" (không khoảng trắng) → danh sách lệnh khớp. Không phải lệnh → null (menu đóng).
  function khopLenh(chu, ds, kichHoat = '/') {
    const t = String(chu || '').replace(/\u200b/g, '').trim();
    if (!t.startsWith(kichHoat) || t.length > kichHoat.length + 24) return null;
    const q = t.slice(kichHoat.length).toLowerCase();
    if (q && !/^[\p{L}\p{N}_-]+$/u.test(q)) return null;
    if (kichHoat === '/' && q.startsWith('/')) return null;
    const dau = [], giua = [];
    for (const l of ds) {
      if (!q || l.ten.startsWith(q) || l.en.startsWith(q)) dau.push(l);
      else if (q.length >= 3 && (l.ten.includes(q) || l.en.includes(q))) giua.push(l);   // khớp giữa tên chỉ khi gõ ≥ 3 chữ
    }
    return { q, ds: dau.concat(giua) };
  }

  // ---- Ngôn ngữ hội thoại ----
  const DAU_VIET = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi;
  function doanNgonNgu(chu, macDinh = 'vi') {
    const s = String(chu || '').slice(0, 3000);
    if (s.replace(/\s/g, '').length < 8) return macDinh;
    const n = (s.match(DAU_VIET) || []).length;
    return n >= 2 ? 'vi' : /[a-z]{3,}/i.test(s) ? 'en' : macDinh;
  }

  // ---- Nhắc khi gõ ----
  const MO_HO = /^(?:(?:pls|please|plz|ơi|nhé|nha|đi|giúp|giùm|hộ|mình|tôi|em|anh|bạn|lại|vẫn|cái|này|nó)\s+)*(sửa|fix|lỗi|bị lỗi|vẫn lỗi|không chạy|ko chạy|k chạy|không được|ko được|chưa được|hỏng|làm lại|làm tiếp|tiếp đi|it(?:'s| is)? (?:not working|broken)|doesn'?t work|not working|still (?:broken|failing|not working)|error|broken|again|continue|try again)\b/iu;
  const GIONG_LOG = /(error|exception|warn(?:ing)?|traceback|fatal|panic|^\s+at\s|\b\d{1,2}:\d{2}:\d{2}\b|^\s*\[\w+\])/im;
  const DOI_CHU_DE = /^\s*(câu hỏi khác|hỏi khác|hỏi thêm cái khác|chuyển sang|chủ đề khác|việc khác|chuyện khác|à mà|btw\b|by the way|unrelated|new question|different question|another question|off[- ]topic|switching to)/iu;

  // chu = nội dung ô nhập; ctx = { token (cả hội thoại), cfg }. Trả về [{ loai, chu }], loại quan trọng trước.
  function nhacKhiGo(chu, ctx) {
    const s = String(chu || ''), c = (ctx && ctx.cfg) || L.MAC_DINH, out = [];
    const t = s.trim();
    if (!t) return out;
    const tok = L.uocToken(s), dong = s.split('\n').length;
    const dongLog = s.split('\n').filter((d) => GIONG_LOG.test(d)).length;
    if (dong > 150 || (tok > 2000 && dongLog >= 5)) out.push({ loai: 'log', chu: M('hintLog', dong, L.k(tok)) });
    else if (tok > c.dan) out.push({ loai: 'dan', chu: M('ruleDan', L.k(tok)) });
    const tu = t.split(/\s+/).length;
    if (tu <= 6 && !/[`{}();=<>]/.test(t) && MO_HO.test(t)) out.push({ loai: 'moHo', chu: M('hintVague') });
    if (tok < 1500 && (t.match(/[?？]/g) || []).length >= 3) out.push({ loai: 'nhieuHoi', chu: M('hintManyQ') });
    if (ctx && ctx.token > c.daiVang && DOI_CHU_DE.test(t)) out.push({ loai: 'doiChuDe', chu: M('hintNewTopic', L.k(ctx.token)) });
    return out;
  }

  // ---- Chip gợi ý câu hỏi tiếp ----
  // tra = { chu (chữ câu trả lời cuối), code (số khối code), buoc (số mục danh sách đánh số), bang (số bảng) }
  // ctx = { token, cfg, ngonNgu, sauTomTat }. Trả về tối đa 3 chip { nhan, chu, hanhDong? }.
  const CHIP = {
    vi: {
      test: ['Viết test', LENH[4].vi.chu],
      giaiCode: ['Giải thích từng phần', 'Giải thích từng phần của đoạn code trên, ngắn gọn, theo thứ tự chạy.'],
      buoc1: ['Làm bước 1 trước', 'Làm bước 1 trước. Xong thì dừng để mình kiểm tra rồi mới sang bước 2.'],
      ruiRo: ['Bước nào rủi ro nhất?', 'Trong các bước trên, bước nào dễ sai hoặc rủi ro nhất? Vì sao, và phòng thế nào?'],
      bang: ['Xuất bảng ra CSV', 'Xuất bảng trên ra dạng CSV trong 1 khối code.'],
      tomLai: ['Tóm lại 3 ý chính', 'Tóm lại câu trả lời trên thành 3 ý chính, mỗi ý 1 dòng.'],
      phanBien: ['Phản biện', LENH[3].vi.chu],
      tomTat: ['Tóm tắt & mở chat mới', LENH[0].vi.chu],
      moChat: ['Mở chat mới với bản tóm tắt'],
    },
    en: {
      test: ['Write tests', LENH[4].enT.chu],
      giaiCode: ['Explain each part', 'Explain each part of the code above briefly, in execution order.'],
      buoc1: ['Do step 1 first', 'Do step 1 first. Then stop so I can check before step 2.'],
      ruiRo: ['Riskiest step?', 'Which of these steps is most likely to go wrong or is riskiest? Why, and how to guard against it?'],
      bang: ['Export table as CSV', 'Export the table above as CSV in one code block.'],
      tomLai: ['3 key points', 'Sum up the answer above in 3 key points, one line each.'],
      phanBien: ['Critique', LENH[3].enT.chu],
      tomTat: ['Summarize & new chat', LENH[0].enT.chu],
      moChat: ['Open new chat with this summary'],
    },
  };
  // tra.ai = các câu AI tự gợi ý (dòng "»"): có thì dùng, thêm chip "Tóm tắt & mở chat mới" nếu hội thoại đã dài.
  const rut = (t, n = 60) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
  function goiYTiep(tra, ctx) {
    const ng = (ctx && ctx.ngonNgu) === 'en' ? 'en' : 'vi', B = CHIP[ng], c = (ctx && ctx.cfg) || L.MAC_DINH;
    const chip = (k, extra) => ({ loai: k, nhan: B[k][0], chu: B[k][1], ...extra });
    if (!tra) return [];
    if (ctx && ctx.sauTomTat && String(tra.chu || '').trim()) return [chip('moChat', { hanhDong: 'moChatMoi' })];
    if (Array.isArray(tra.ai) && tra.ai.length) {
      const out = tra.ai.slice(0, 3).map((t) => ({ loai: 'ai', nhan: rut(t), chu: t }));
      if (ctx && ctx.token > c.daiVang) out.push(chip('tomTat', { hanhDong: 'tomTat' }));
      return out;
    }
    if (!String(tra.chu || '').trim()) return [];
    const chu = String(tra.chu).trim();
    // AI đang hỏi lại người dùng → để người dùng trả lời, không chen gợi ý theo luật (gợi ý của chính AI qua dòng "»" thì vẫn dùng).
    if (aiDangHoi(chu)) return [];
    const out = [];
    if (ctx && ctx.token > c.daiVang) out.push(chip('tomTat', { hanhDong: 'tomTat' }));
    if (tra.code > 0) out.push(chip('test'), chip('giaiCode'));
    if (tra.buoc >= 3) out.push(chip('buoc1'), chip('ruiRo'));
    if (tra.bang > 0) out.push(chip('bang'));
    if (L.uocToken(chu) > 700) out.push(chip('tomLai'));
    if (!out.length || (out.length === 1 && out[0].loai === 'tomTat')) out.push(chip('phanBien'));
    return out.slice(0, 3);
  }

  // AI hỏi lại: câu cuối có "?"; câu trả lời ngắn mà có câu hỏi (vd "Dự án dùng thư viện test nào? Ví dụ: Jest, Vitest… cho mình biết nhé.");
  // hoặc đoạn cuối nhờ người dùng cho biết/chọn.
  const NHO_TRA_LOI = /(cho (mình|tôi|em|anh|chị) biết|bạn (muốn|có muốn|chọn|thích|đang dùng|dùng) .*(nào|gì|không)|bạn chọn|let me know|which (one|option|do you)|do you (want|prefer)|would you like)/iu;
  function aiDangHoi(chu) {
    const t = String(chu || '').trim();
    if (/[?？]\s*$/.test(t.slice(-160).replace(/[)\]*_`\s]+$/, ''))) return true;
    if (t.length < 1200 && /[?？](\s|$)/.test(t)) return true;
    return NHO_TRA_LOI.test(t.slice(-300));
  }

  // Đếm mục danh sách đánh số trong chữ thuần (khi trang không dùng <ol>): "1. …", "2) …", "Bước 3: …"
  function demBuoc(chu) {
    return (String(chu || '').match(/^\s*(?:\d{1,2}[.)]|(?:bước|step)\s+\d{1,2}\s*[:.)-])\s+\S/gimu) || []).length;
  }

  // ---- Gợi ý thông minh: dòng "»" do AI của trang viết ----
  // "»" có thể bị bọc trong in đậm / nghiêng / trích dẫn / gạch đầu dòng.
  const DAU_DONG = /^[\s>*_~#•-]*»\s*/;
  const laDongGoiY = (dong) => DAU_DONG.test(String(dong || ''));
  // 1 dòng "» a | b | c" → ['a', 'b', 'c']: bỏ ngoặc kép, đánh số, in đậm; câu rỗng/trùng/quá dài (> 200 ký tự) thì bỏ; tối đa 3.
  function tachCau(dong) {
    const out = [];
    for (let c of String(dong || '').replace(DAU_DONG, '').split(/\s*[|｜]\s*/)) {
      c = c.replace(/\*\*|__|`/g, '').replace(/^[\s*_"“”'‘’]+|[\s*_"“”'‘’]+$/g, '').replace(/^\d{1,2}[.)]\s+/, '').trim();
      if (c.length < 2 || c.length > 200 || out.includes(c)) continue;
      out.push(c);
      if (out.length === 3) break;
    }
    return out;
  }
  // chu = chữ câu trả lời. Dòng "»" phải là 1 trong 2 dòng có chữ cuối cùng và nằm ngoài khối ``` .
  // Trả về { cau, conLai } (conLai = câu trả lời đã bỏ dòng đó) hoặc null.
  function tachDongGoiY(chu) {
    const dong = String(chu || '').split('\n'), coChu = [];
    let trongCode = false;
    dong.forEach((d, i) => {
      if (/^\s*```/.test(d)) { trongCode = !trongCode; coChu.push(-1); return; }
      if (d.trim()) coChu.push(trongCode ? -1 : i);
    });
    for (const i of coChu.slice(-2).reverse()) {
      if (i < 0 || !laDongGoiY(dong[i])) continue;
      const cau = tachCau(dong[i]);
      if (!cau.length) return null;
      return { cau, conLai: dong.filter((_, j) => j !== i).join('\n').trim() };
    }
    return null;
  }

  const api = { LENH, dsLenh, noiDung, khopLenh, doanNgonNgu, nhacKhiGo, goiYTiep, demBuoc, aiDangHoi, TEN_HOP_LE, CAU_DAN, laDongGoiY, tachCau, tachDongGoiY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.MatGoiY = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
