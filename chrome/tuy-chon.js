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

// ---- Gợi ý khi chat: bật/tắt (storage.sync 'goiY') + lệnh riêng (storage.local 'lenhRieng') ----
const G = globalThis.MatGoiY, g = document.getElementById('g'), tt2 = document.getElementById('tt2'), hopRieng = document.getElementById('rieng');
const GY_MAC_DINH = { lenh: true, nhac: true, chip: true, kichHoat: '', thongMinh: true, anDong: true, kieu: 'mo' };
const CONG_TAC = ['lenh', 'nhac', 'chip', 'thongMinh', 'anDong'];
const ngUi = M('uiLang') === 'en' ? 'en' : 'vi';
const baoG = (t, loi) => { tt2.style.color = loi ? '#e77' : ''; tt2.textContent = t; setTimeout(() => { tt2.textContent = ''; }, loi ? 5000 : 2000); };
for (const l of G.LENH) {
  const li = document.createElement('li'), b = document.createElement('b');
  b.textContent = '/' + (ngUi === 'en' ? l.en : l.ten);
  li.append(b, ' ', G.noiDung(l, ngUi).mo);
  document.getElementById('sanco').append(li);
}
function themDong(l = {}) {
  const d = document.createElement('div'); d.className = 'lenh';
  const ten = Object.assign(document.createElement('input'), { placeholder: M('optName'), value: l.ten || '', maxLength: 24 });
  const mo = Object.assign(document.createElement('input'), { placeholder: M('optDesc'), value: l.mo || '', maxLength: 80 });
  const chu = Object.assign(document.createElement('textarea'), { placeholder: M('optText'), value: l.chu || '', maxLength: 4000 });
  const xoa = Object.assign(document.createElement('button'), { type: 'button', className: 'phu xoa', textContent: M('optDel') });
  xoa.onclick = () => d.remove();
  ten.dataset.k = 'ten'; mo.dataset.k = 'mo'; chu.dataset.k = 'chu';
  d.append(ten, mo, xoa, chu);
  hopRieng.append(d);
}
document.getElementById('them').onclick = () => { if (hopRieng.children.length < 30) themDong(); };
chrome.storage.sync.get('goiY').then((r) => {
  const c = { ...GY_MAC_DINH, ...(r.goiY || {}) };
  for (const k of CONG_TAC) g.elements[k].checked = !!c[k];
  g.elements.kichHoat.value = c.kichHoat;
  g.elements.kieu.value = c.kieu === 'chip' ? 'chip' : 'mo';
});
chrome.storage.local.get('lenhRieng').then((r) => { for (const l of r.lenhRieng || []) themDong(l); });
g.addEventListener('submit', async (e) => {
  e.preventDefault();
  const ds = [];
  for (const d of hopRieng.children) {
    const v = (k) => d.querySelector(`[data-k="${k}"]`).value.trim();
    const l = { ten: v('ten').replace(/^\/+/, '').toLowerCase(), mo: v('mo'), chu: v('chu') };
    if (!l.ten && !l.chu) continue;
    if (!G.TEN_HOP_LE.test(l.ten) || !l.chu) return baoG(M('optBadName', l.ten || '—'), true);
    ds.push(l);
  }
  const c = { kichHoat: ['', '/', '//'].includes(g.elements.kichHoat.value) ? g.elements.kichHoat.value : '', kieu: g.elements.kieu.value === 'chip' ? 'chip' : 'mo' };
  for (const k of CONG_TAC) c[k] = g.elements[k].checked;
  await chrome.storage.sync.set({ goiY: c });
  await chrome.storage.local.set({ lenhRieng: ds.slice(0, 30) });
  baoG(M('optSaved'));
});

// ---- Gợi ý thông minh: câu dặn để dán vào cài đặt của trang + trang nào đã thấy dòng "»" (storage.local 'thayGoiY', do goi-y-ui.js ghi) ----
const cauDan = document.getElementById('cauDan'), tt3 = document.getElementById('tt3');
cauDan.value = G.CAU_DAN[ngUi];
document.getElementById('chepDan').onclick = async () => {
  try { await navigator.clipboard.writeText(cauDan.value); } catch { cauDan.select(); document.execCommand('copy'); }
  tt3.textContent = M('optSmartCopied'); setTimeout(() => { tt3.textContent = ''; }, 2000);
};
const NOI_DAN = [
  { ten: 'Claude', url: 'https://claude.ai/settings/profile', cho: 'optWhereClaude' },
  { ten: 'ChatGPT', url: 'https://chatgpt.com/#settings/Personalization', cho: 'optWhereChatGPT' },
  { ten: 'Gemini', url: 'https://gemini.google.com/saved-info', cho: 'optWhereGemini' },
];
function veNoiDan(thay = {}) {
  const ul = document.getElementById('noiDan'); ul.textContent = '';
  for (const n of NOI_DAN) {
    const li = document.createElement('li'), a = Object.assign(document.createElement('a'), { href: n.url, target: '_blank', rel: 'noopener', textContent: n.ten });
    const tt = document.createElement('span');
    tt.className = thay[n.ten] ? 'co' : '';
    tt.textContent = thay[n.ten] ? '✓ ' + M('optSmartSeen', new Date(thay[n.ten]).toLocaleString()) : M('optSmartNotSeen');
    li.append(a, ': ' + M(n.cho) + ' · ', tt);
    ul.append(li);
  }
}
chrome.storage.local.get('thayGoiY').then((r) => veNoiDan(r.thayGoiY || {}));
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.thayGoiY) veNoiDan(ch.thayGoiY.newValue || {}); });
