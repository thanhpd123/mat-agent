'use strict';
const L = globalThis.MatLuat, f = document.getElementById('f'), tt = document.getElementById('tt');
const M = L.M;
document.documentElement.lang = (chrome.i18n.getUILanguage() || 'en').slice(0, 2);
document.title = M('extName');
for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = M(e.dataset.i18n);
for (const e of document.querySelectorAll('[data-i18n-html]')) e.innerHTML = M(e.dataset.i18nHtml);   // chuỗi tự viết trong _locales/, không lấy từ trang
const bao = (t) => { tt.textContent = t; setTimeout(() => { tt.textContent = ''; }, 2000); };
function dien(c) {
  for (const [k, v] of Object.entries(c)) {
    const el = f.elements[k]; if (!el) continue;
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
  }
}
chrome.storage.sync.get('nguong').then((r) => dien({ ...L.MAC_DINH, ...(r.nguong || {}) }));
f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const c = {};
  for (const [k, v] of Object.entries(L.MAC_DINH)) {
    const el = f.elements[k];
    if (typeof v === 'boolean') c[k] = el.checked;
    else { const n = Number(el.value); c[k] = Number.isFinite(n) && n > 0 ? n : v; }
  }
  await chrome.storage.sync.set({ nguong: c });
  bao(M('optSaved'));
});
document.getElementById('mac').onclick = async () => { await chrome.storage.sync.remove('nguong'); dien(L.MAC_DINH); bao(M('optReset')); };
document.getElementById('xoa').onclick = async () => { await chrome.storage.local.remove('daBao'); bao(M('optForgotten')); };
