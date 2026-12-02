// Mắt Agent — bảng chuỗi song ngữ Việt/Anh cho giao diện web.
// Ngôn ngữ: trạm ép bằng --lang / MAT_AGENT_LANG (qua /lang.js → window.MAT_LANG); không ép thì theo navigator.language
// (bắt đầu bằng "vi" → tiếng Việt, còn lại → tiếng Anh). Phía Node có bảng riêng ở i18n.js (thư mục gốc).
(function (g) {
  'use strict';
  const VI = {
    'page.title': 'Mắt Agent',
    'page.desc': 'Xem agent đang nghĩ gì, làm gì',
    'brand': 'mắt',
    'brand.title': 'Mắt Agent',
    'session.aria': 'Chọn phiên',
    'status.title': 'Trạng thái kết nối',
    'filter.btn': 'lọc',
    'filter.title': 'Lọc',
    'health.title': 'Sức khoẻ phiên: bấm để xem cảnh báo',
    'chip.user': 'bạn', 'chip.think': 'nghĩ', 'chip.tool': 'lệnh', 'chip.edit': 'sửa', 'chip.result': 'kết quả',
    'chip.text': 'đáp', 'chip.sys': 'hệ thống', 'chip.gon': 'gọn', 'chip.follow': 'tự sang phiên mới',
    'login.html': 'Nhập mã truy cập (in ra ở terminal khi chạy <code>mat-agent</code>)',
    'login.ph': 'mã truy cập',
    'login.btn': 'vào',
    'empty.html': 'Chưa thấy phiên agent nào.<br>Mở <code>claude</code> ở một terminal, phiên sẽ tự hiện ở đây.',
    'newLines': 'dòng mới',
    // nhãn cột trái
    'lab.user': 'bạn', 'lab.think': 'nghĩ', 'lab.text': 'đáp', 'lab.sys': 'hệ', 'lab.result': '↳', 'lab.edit': 'sửa', 'lab.steps': 'làm',
    // chế độ gọn: nhãn từng bước
    'step.cmd': 'chạy lệnh',
    'step.read': (n) => 'đọc ' + n,
    'step.grep': (n) => 'tìm ' + n,
    'step.glob': (n) => 'tìm file ' + n,
    'step.edit': (n) => 'sửa ' + n,
    'step.write': (n) => 'ghi ' + n,
    'step.agent': (n) => 'giao sub-agent: ' + n,
    'step.webfetch': (h) => 'đọc web ' + h,
    'step.websearch': (q) => 'tìm trên web: ' + q,
    'step.todo': 'cập nhật danh sách việc',
    'step.toolsearch': 'nạp công cụ',
    'step.skill': (n) => 'dùng skill ' + n,
    'steps.show': '▸ xem chi tiết',
    'steps.hide': '▾ ẩn chi tiết',
    'steps.count': (n, err) => `(${n} bước${err ? ` · ${err} lỗi` : ''})`,
    'diff.view': 'xem thay đổi',
    'detail': 'chi tiết',
    'empty.result': '(trống)',
    'lines': (n) => `(${n} dòng)`,
    'think.hidden': '··· (nội dung suy nghĩ không được lưu)',
    // sức khoẻ phiên
    'h.ctxTitle': (v, r) => `Cỡ context lượt gần nhất (mốc vàng ${v}, đỏ ${r})`,
    'h.ctx': 'context',
    'h.callsTitle': 'Số lần gọi model · số tin bạn gõ',
    'h.calls': (c, p) => `<b>${c}</b> lượt · <b>${p}</b> tin`,
    'h.totalTitle': 'Tổng token đã xử lý trong phiên (ước tính)',
    'h.tokens': 'token',
    'h.sub': 'sub-agent',
    'h.browser': 'trình duyệt',
    'h.alerts': (n) => `⚠ ${n} cảnh báo`,
    'h.ok': '✓ ổn',
    // kết nối
    'st.opening': 'đang mở…',
    'st.live': '● trực tiếp',
    'st.lost': 'mất kết nối, thử lại…',
    'ago.now': 'vừa xong', 'ago.min': (n) => `${n} phút`, 'ago.hour': (n) => `${n} giờ`, 'ago.day': (n) => `${n} ngày`,
    'update.text': (ban, cur) => `Có bản mới ${ban} (đang dùng ${cur}) → tải`,
    'update.hide': 'Ẩn tới bản sau',
  };
  const EN = {
    'page.title': 'Mắt Agent',
    'page.desc': 'Watch what your agent is thinking and doing',
    'brand': 'eye',
    'brand.title': 'Mắt Agent',
    'session.aria': 'Choose session',
    'status.title': 'Connection status',
    'filter.btn': 'filter',
    'filter.title': 'Filter',
    'health.title': 'Session health: click to see warnings',
    'chip.user': 'you', 'chip.think': 'thinking', 'chip.tool': 'commands', 'chip.edit': 'edits', 'chip.result': 'results',
    'chip.text': 'replies', 'chip.sys': 'system', 'chip.gon': 'compact', 'chip.follow': 'follow new session',
    'login.html': 'Enter the access code (printed in the terminal when you run <code>mat-agent</code>)',
    'login.ph': 'access code',
    'login.btn': 'go',
    'empty.html': 'No agent session yet.<br>Open <code>claude</code> in a terminal and the session will show up here.',
    'newLines': 'new lines',
    'lab.user': 'you', 'lab.think': 'think', 'lab.text': 'reply', 'lab.sys': 'sys', 'lab.result': '↳', 'lab.edit': 'edit', 'lab.steps': 'did',
    'step.cmd': 'run command',
    'step.read': (n) => 'read ' + n,
    'step.grep': (n) => 'search ' + n,
    'step.glob': (n) => 'find files ' + n,
    'step.edit': (n) => 'edit ' + n,
    'step.write': (n) => 'write ' + n,
    'step.agent': (n) => 'hand to sub-agent: ' + n,
    'step.webfetch': (h) => 'read web ' + h,
    'step.websearch': (q) => 'web search: ' + q,
    'step.todo': 'update task list',
    'step.toolsearch': 'load tools',
    'step.skill': (n) => 'use skill ' + n,
    'steps.show': '▸ show details',
    'steps.hide': '▾ hide details',
    'steps.count': (n, err) => `(${n} step${n === 1 ? '' : 's'}${err ? ` · ${err} failed` : ''})`,
    'diff.view': 'view changes',
    'detail': 'details',
    'empty.result': '(empty)',
    'lines': (n) => `(${n} line${n === 1 ? '' : 's'})`,
    'think.hidden': '··· (thinking content is not saved)',
    'h.ctxTitle': (v, r) => `Context size of the latest turn (yellow at ${v}, red at ${r})`,
    'h.ctx': 'context',
    'h.callsTitle': 'Model calls · messages you typed',
    'h.calls': (c, p) => `<b>${c}</b> call${c === 1 ? '' : 's'} · <b>${p}</b> msg${p === 1 ? '' : 's'}`,
    'h.totalTitle': 'Total tokens processed in this session (estimate)',
    'h.tokens': 'tokens',
    'h.sub': 'sub-agents',
    'h.browser': 'browser',
    'h.alerts': (n) => `⚠ ${n} warning${n === 1 ? '' : 's'}`,
    'h.ok': '✓ ok',
    'st.opening': 'opening…',
    'st.live': '● live',
    'st.lost': 'connection lost, retrying…',
    'ago.now': 'just now', 'ago.min': (n) => `${n} min`, 'ago.hour': (n) => `${n} h`, 'ago.day': (n) => `${n} d`,
    'update.text': (ban, cur) => `New version ${ban} available (you have ${cur}) → download`,
    'update.hide': 'Hide until the next version',
  };
  const TABLES = { vi: VI, en: EN };

  const toLang = (v) => (/^vi/i.test(String(v || '')) ? 'vi' : 'en');
  function pick(win) {
    if (win && win.MAT_LANG) return toLang(win.MAT_LANG);
    const nav = win && win.navigator;
    return toLang((nav && (nav.language || (nav.languages && nav.languages[0]))) || 'vi');
  }
  let lang = pick(g);
  const setLang = (l) => { lang = toLang(l); };
  const t = (key, ...a) => {
    const v = TABLES[lang][key];
    if (v === undefined) return key;
    return typeof v === 'function' ? v(...a) : v;
  };

  // Điền chữ cho phần tĩnh của index.html: data-i18n (chữ), data-i18n-html (có thẻ, chuỗi tự viết), data-i18n-title / -aria / -ph.
  function apply(doc) {
    doc.documentElement.lang = lang;
    doc.title = t('page.title');
    const d = doc.querySelector('meta[name=description]'); if (d) d.setAttribute('content', t('page.desc'));
    for (const e of doc.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
    for (const e of doc.querySelectorAll('[data-i18n-html]')) e.innerHTML = t(e.dataset.i18nHtml);
    for (const e of doc.querySelectorAll('[data-i18n-title]')) e.title = t(e.dataset.i18nTitle);
    for (const e of doc.querySelectorAll('[data-i18n-aria]')) e.setAttribute('aria-label', t(e.dataset.i18nAria));
    for (const e of doc.querySelectorAll('[data-i18n-ph]')) e.placeholder = t(e.dataset.i18nPh);
  }

  const api = { t, TABLES, setLang, apply, lang: () => lang, pick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.MatI18n = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
