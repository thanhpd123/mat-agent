// Giả lập API chrome.* cho content script khi chạy thử trên trang giả (không phải tiện ích thật).
// Ghi lại mọi tin do.js gửi cho nen.js vào window.__gui; ghiKetQua() in kết quả vào <pre id="kq"> để --dump-dom đọc.
'use strict';
window.__gui = [];
Object.defineProperty(window, 'chrome', { configurable: true, writable: true, value: {
  runtime: { id: 'thu', sendMessage(m) { window.__gui.push(m); return Promise.resolve(); } },
  storage: {
    sync: { get: () => Promise.resolve(window.__sync || {}) },
    local: { get: (k) => Promise.resolve({ [k]: (window.__local || {})[k] }), set(o) { Object.assign(window.__local = window.__local || {}, o); window.__gui.push({ loai: 'local.set', khoa: Object.keys(o) }); return Promise.resolve(); }, remove(k) { delete (window.__local || {})[k]; return Promise.resolve(); } },
    onChanged: { addListener() {} },
  },
} });
// chrome.i18n giả: đọc _locales/<ngôn ngữ>/messages.json bằng XHR đồng bộ (trang thử luôn tiếng Việt, đổi bằng ?lang=en).
const ngonNgu = new URLSearchParams(location.search).get('lang') || 'vi';
const bangChuoi = (() => { const x = new XMLHttpRequest(); x.open('GET', `/_locales/${ngonNgu}/messages.json`, false); x.send(); return JSON.parse(x.responseText); })();
window.chrome.i18n = {
  getUILanguage: () => ngonNgu,
  getMessage(k, a = []) {
    const e = bangChuoi[k]; if (!e) return '';
    const ph = e.placeholders || {};
    return e.message.replace(/\$(\w+)\$/g, (_, n) => (ph[n.toLowerCase()] || { content: '' }).content).replace(/\$(\d)/g, (_, d) => a[d - 1] ?? '');
  },
};
window.__matHost = new URLSearchParams(location.search).get('host') || 'gemini.google.com';
const chuDai = (n) => 'Đây là một đoạn hội thoại khá dài để thử ước lượng token. '.repeat(n);
function themTin(n, dai = 1) {
  const main = document.querySelector('main');
  for (let i = 0; i < n; i++) {
    const q = document.createElement('user-query');
    q.innerHTML = `<div class="query-text">Câu hỏi ${i}: ${chuDai(dai)}</div>`;
    const a = document.createElement('model-response');
    a.innerHTML = `<message-content>Trả lời ${i}: ${chuDai(dai * 4)}</message-content>`;
    main.append(q, a);
  }
}
function ghiKetQua() {
  const goc = document.querySelector('mat-agent-web');
  const nut = goc && goc.shadowRoot.querySelector('.nut');
  const pre = document.createElement('pre');
  pre.id = 'kq';
  pre.textContent = JSON.stringify({ nut: nut ? nut.textContent : null, gui: window.__gui, kq: window.__kq });
  document.body.appendChild(pre);
}
