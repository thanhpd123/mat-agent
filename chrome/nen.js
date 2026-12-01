// Mắt Agent cho chat web: service worker. Nhận tin từ do.js: đặt "?" trên biểu tượng tiện ích khi đọc trang lỗi, bắn thông báo
// (mỗi loại 1 lần/hội thoại, nhớ trong chrome.storage.local 60 ngày), bấm thông báo thì về đúng tab.
'use strict';
importScripts('luat.js');   // MatLuat.linkBaoLoi
const NGAY = 86400000;
let hang = Promise.resolve();   // xếp hàng ghi storage để 2 cảnh báo cùng lúc không đè nhau

chrome.runtime.onMessage.addListener((m, sender) => {
  const tab = sender.tab;
  if (m.loai === 'badge' && tab) {
    chrome.action.setBadgeText({ tabId: tab.id, text: m.text || '' }).catch(() => {});
    chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: m.mau || '#777' }).catch(() => {});
  } else if (m.loai === 'bao' && tab) {
    hang = hang.then(() => bao(m, tab)).catch(() => {});
  } else if (m.loai === 'baoLoi' && m.s) {
    const url = MatLuat.linkBaoLoi(m.s, chrome.runtime.getManifest().version, navigator.userAgent.match(/(Chrome|Edg|Brave)\/[\d.]+/g)?.join(' ') || MatLuat.M('browserUnknown'));
    chrome.tabs.create({ url }).catch(() => {});
  } else if (m.loai === 'tuyChon') {
    chrome.runtime.openOptionsPage();
  }
});

async function bao(m, tab) {
  const { daBao = {} } = await chrome.storage.local.get('daBao');
  if (daBao[m.khoa]) return;
  const now = Date.now();
  daBao[m.khoa] = now;
  for (const key of Object.keys(daBao)) if (now - daBao[key] > 60 * NGAY) delete daBao[key];
  await chrome.storage.local.set({ daBao });
  chrome.notifications.create(`t${tab.id}w${tab.windowId}n${now}`, {
    type: 'basic', iconUrl: 'icon-128.png', title: m.tieuDe, message: m.chu, priority: m.muc === 'do' ? 2 : 0,
  });
}

chrome.notifications.onClicked.addListener((id) => {
  const r = /^t(\d+)w(\d+)/.exec(id);
  if (r) {
    chrome.tabs.update(+r[1], { active: true }).catch(() => {});
    chrome.windows.update(+r[2], { focused: true }).catch(() => {});
  }
  chrome.notifications.clear(id);
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
