'use strict';
const L = globalThis.MatLuat, f = document.getElementById('f'), tt = document.getElementById('tt');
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
  bao('Đã lưu, trang chat tự áp dụng.');
});
document.getElementById('mac').onclick = async () => { await chrome.storage.sync.remove('nguong'); dien(L.MAC_DINH); bao('Đã về mặc định.'); };
document.getElementById('xoa').onclick = async () => { await chrome.storage.local.remove('daBao'); bao('Đã quên, cảnh báo sẽ báo lại.'); };
