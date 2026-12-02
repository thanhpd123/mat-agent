// Mắt Agent cho chat web: giao diện gợi ý trên trang chat, nằm ngay trên khung ô nhập.
//  - Menu lệnh "/" (↑↓ chọn, Enter/Tab điền, Esc đóng). Chỉ chặn phím khi menu đang hiện.
//  - Thanh nhắc khi gõ (✕ = ẩn loại đó trong hội thoại này).
//  - Chip gợi ý câu hỏi tiếp khi AI trả lời xong và ô nhập trống; sau /tomtat: nút "Mở chat mới với bản tóm tắt".
//    Câu trả lời có dòng "» a | b | c" (AI của trang tự viết nhờ câu dặn ở trang Tuỳ chọn) → ẩn dòng đó, a/b/c thành chip.
// CHỈ điền chữ vào ô nhập, không bao giờ tự gửi. Không gửi dữ liệu ra ngoài. Logic nằm ở goi-y.js, selector ở sites.js.
(function () {
  'use strict';
  const host = globalThis.__matHost || location.hostname;   // __matHost: chỉ dùng khi chạy thử
  const site = globalThis.MatSites && globalThis.MatSites[host];
  const L = globalThis.MatLuat, G = globalThis.MatGoiY;
  if (!site || !L || !G || globalThis.__matGoiYChay) return;
  globalThis.__matGoiYChay = true;
  const M = L.M;

  // kichHoat '' = theo trang (sites.js), không có thì "/"
  // Bật/tắt ở storage.sync 'goiY'; lệnh riêng ở storage.local 'lenhRieng' (có thể dài, sync chỉ cho 8 KB/mục).
  // thongMinh: dùng dòng "»" của AI làm chip; anDong: ẩn dòng đó khỏi câu trả lời.
  // kieu: 'mo' = 1 gợi ý chữ mờ ngay trong ô nhập (như Claude Code), 'chip' = hàng chip trên ô nhập.
  const MAC_DINH = { lenh: true, nhac: true, chip: true, kichHoat: '', thongMinh: true, anDong: true, kieu: 'mo' };
  let gy = { ...MAC_DINH }, rieng = [], ds = G.dsLenh(), nguong = { ...L.MAC_DINH }, s = null;
  const chromeOk = () => { try { return !!(chrome && chrome.runtime && chrome.runtime.id); } catch { return false; } };
  const apDung = (v) => { gy = { ...MAC_DINH, ...(v || {}) }; if (!gy.thongMinh || !gy.anDong) hienLaiDong(); chipKhoa = traTruoc = ''; };
  const datRieng = (v) => { rieng = Array.isArray(v) ? v : []; ds = G.dsLenh(rieng); };
  try {
    chrome.storage.sync.get(['goiY', 'nguong']).then((r) => { apDung(r.goiY); nguong = { ...L.MAC_DINH, ...(r.nguong || {}) }; ve(); }).catch(() => {});
    chrome.storage.local.get('lenhRieng').then((r) => datRieng(r.lenhRieng)).catch(() => {});
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'local' && ch.lenhRieng) datRieng(ch.lenhRieng.newValue);
      if (area !== 'sync' && !(area === 'local' && ch.lenhRieng)) return;
      if (ch.goiY) apDung(ch.goiY.newValue);
      if (ch.nguong) nguong = { ...L.MAC_DINH, ...(ch.nguong.newValue || {}) };
      xetMenu(); ve();
    });
  } catch {}
  const kichHoat = () => gy.kichHoat || site.kichHoat || '/';
  const uiNg = () => M('uiLang') === 'en' ? 'en' : 'vi';   // cùng ngôn ngữ với chữ giao diện (_locales đang dùng)
  const norm = (t) => String(t || '').replace(/[\s\u200b]+/g, ' ').trim();
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---- Đọc trang ----
  const KHOI_CODE = 'pre, .cm-editor, [data-code-block]';
  function timO() {
    for (const sel of site.o) {
      let els;
      try { els = document.querySelectorAll(sel); } catch { continue; }
      for (const e of els) if (e.offsetParent !== null && !e.closest(KHOI_CODE)) return e;   // bỏ khối code sửa được trong câu trả lời (ChatGPT 12/2026)
    }
    return null;
  }
  const chuO = (el) => !el ? '' : el.tagName === 'TEXTAREA' ? el.value : el.innerText || '';
  function khungCua(el) {
    for (const sel of site.khung || []) { try { const k = el.closest(sel); if (k) return k; } catch {} }
    return el;
  }
  function cuoi(dsSel) {
    for (const sel of dsSel) {
      let els;
      try { els = document.querySelectorAll(sel); } catch { continue; }
      if (els.length) return els[els.length - 1];
    }
    return null;
  }
  const dangTraLoi = () => (site.dangTraLoi || []).some((sel) => { try { return !!document.querySelector(sel); } catch { return false; } });
  // Ngôn ngữ câu lệnh: theo tin hỏi cuối; chat trống thì theo ngôn ngữ trang web ưu tiên của trình duyệt (navigator.language),
  // vì nhiều người để giao diện Chrome tiếng Anh mà vẫn chat tiếng Việt.
  const ngMacDinh = () => /^vi/i.test(navigator.language || '') ? 'vi' : uiNg();
  const ngHoiThoai = () => { const h = cuoi(site.hoi); return G.doanNgonNgu(h ? h.textContent : '', ngMacDinh()); };

  // ---- Điền ô nhập: dán giả (ProseMirror/Quill tự xử lý, giữ xuống dòng) → execCommand → chép clipboard ----
  // Trình soạn thảo nhận sự kiện dán (preventDefault) nhưng chèn chữ SAU một nhịp (Quill của Gemini): phải chờ nó xong, không thì
  // đường lùi execCommand chèn thêm lần nữa → chữ bị lặp đôi (lỗi thử thật 2/12/2026). Chờ tối đa ~600 ms rồi mới lùi.
  function dien(el, chu) {
    el.focus();
    if (el.tagName === 'TEXTAREA') {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, chu);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const dung = () => norm(chuO(el)) === norm(chu);
    const chonHet = () => { const r = document.createRange(); r.selectNodeContents(el); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); };
    const lui = () => {
      if (dung()) return;
      chonHet();   // chọn hết rồi chèn: thay toàn bộ ô (kể cả phần trình soạn thảo đã dán dở), không cộng dồn
      try { document.execCommand('insertText', false, chu); } catch {}
      if (dung()) return;
      try { navigator.clipboard.writeText(chu); } catch {}
      baoTam(M('fillCopied'));
    };
    chonHet();
    let nhan = false;
    try {
      const dt = new DataTransfer(); dt.setData('text/plain', chu);
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      el.dispatchEvent(ev);
      nhan = ev.defaultPrevented;
    } catch {}
    if (dung()) return;
    if (!nhan) return lui();
    let lan = 0;
    const cho = setInterval(() => { if (dung() || ++lan >= 12) { clearInterval(cho); lui(); } }, 50);
  }
  let tam = null;   // thông báo ngắn trên lớp gợi ý
  function baoTam(chu) { tam = { chu, het: Date.now() + 7000 }; ve(); setTimeout(ve, 7100); }

  // ---- Menu lệnh "/" ----
  let menu = null, anMenuCho = null;
  function xetMenu() {
    const el = timO(), t = chuO(el);
    if (anMenuCho !== null && t !== anMenuCho) anMenuCho = null;
    const k = gy.lenh && el && anMenuCho === null ? G.khopLenh(t, ds, kichHoat()) : null;
    if (!k) { menu = null; return; }
    menu = { q: k.q, ds: k.ds, chon: menu && menu.q === k.q ? Math.min(menu.chon, Math.max(0, k.ds.length - 1)) : 0 };
  }
  function chonLenh(l) {
    const el = timO(); if (!el || !l) return;
    menu = null;
    dien(el, G.noiDung(l, ngHoiThoai()).chu);
    ve();
  }
  window.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;   // đang gõ dấu (bộ gõ tiếng Việt): để yên
    if (!menu) return tabChip(e);
    const el = timO(); if (!el || !(e.target === el || el.contains(e.target))) return;
    if (e.key === 'Escape') { anMenuCho = chuO(el); menu = null; }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!menu.ds.length) return;
      menu.chon = (menu.chon + (e.key === 'ArrowDown' ? 1 : -1) + menu.ds.length) % menu.ds.length;
    } else if ((e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) || (e.key === 'Tab' && !e.shiftKey)) {
      if (!menu.ds.length) return;   // không khớp lệnh nào: Enter gửi như chữ thường
      chonLenh(menu.ds[menu.chon]);
    } else return;
    e.preventDefault(); e.stopImmediatePropagation();
    ve();
  }, true);

  // ---- Nhắc khi gõ ----
  let anNhac = new Set();
  const nhacHienTai = (t) => gy.nhac && norm(t) ? G.nhacKhiGo(t, { token: s ? s.token : 0, cfg: nguong }).find((n) => !anNhac.has(n.loai)) || null : null;

  // ---- Dòng gợi ý "»" của AI ----
  // Tìm khối chữ (p/li/…) cuối câu trả lời bắt đầu bằng "»", ngoài khối code. Ẩn bằng style (không xoá khỏi DOM: trang React không lỗi).
  // Dòng "»" dính chung đoạn với chữ khác (AI quên dòng trống) thì không ẩn được, chỉ đọc gợi ý từ innerText.
  const KHOI_DONG = 'p, li, blockquote, h1, h2, h3, h4, h5, h6';
  function timDongGoiY(dap) {
    const tc = dap.textContent || '';
    if (!tc.includes('»')) return null;
    const els = dap.querySelectorAll(KHOI_DONG);
    for (let i = els.length - 1; i >= Math.max(0, els.length - 4); i--) {
      const e = els[i];
      if (e.closest(KHOI_CODE)) continue;
      const t = (e.textContent || '').trim();
      if (!G.laDongGoiY(t)) continue;
      if (tc.length - tc.lastIndexOf(t) - t.length > 80) return null;   // còn nhiều chữ phía sau: không phải dòng cuối
      const cau = G.tachCau(t);
      if (!cau.length) return null;
      let el = e;   // khối bọc ngoài (trích dẫn, danh sách) chỉ chứa mỗi dòng này thì ẩn cả khối
      for (let p = e.parentElement; p && p !== dap && /^(BLOCKQUOTE|UL|OL|LI)$/.test(p.tagName) && (p.textContent || '').trim() === t; p = p.parentElement) el = p;
      return { el, cau };
    }
    return null;
  }
  const daAn = new Set();
  function anDong(el) {
    if (el.style.display === 'none') return;   // đã ẩn: không ghi DOM lại (xem ghi chú ở ve())
    el.style.setProperty('display', 'none', 'important');
    daAn.add(el);
  }
  function hienLaiDong() { for (const el of daAn) el.style.removeProperty('display'); daAn.clear(); daXet = new WeakMap(); }
  // Ẩn dòng "»" ở MỌI câu trả lời (mở lại chat cũ cũng sạch). Câu trả lời không đổi độ dài thì khỏi xét lại.
  let daXet = new WeakMap(), daGhiThay = false;
  function anDongMoiTraLoi() {
    if (!gy.thongMinh || !gy.anDong) return;
    let els = [];
    for (const sel of site.dap) { try { els = document.querySelectorAll(sel); } catch { continue; } if (els.length) break; }
    for (const d of els) {
      const n = (d.textContent || '').length;
      if (daXet.get(d) === n) continue;
      daXet.set(d, n);
      const g = timDongGoiY(d);
      if (g) { anDong(g.el); ghiDaThay(); }
    }
  }
  // Trang Tuỳ chọn hiện "đã thấy dòng » trên Claude/ChatGPT/Gemini" để người dùng biết câu dặn đã chạy. Chỉ lưu tên trang + thời điểm.
  function ghiDaThay() {
    if (daGhiThay) return;
    daGhiThay = true;
    try { chrome.storage.local.get('thayGoiY').then((r) => chrome.storage.local.set({ thayGoiY: { ...(r.thayGoiY || {}), [site.ten]: Date.now() } })).catch(() => {}); } catch {}
  }

  // ---- Chip gợi ý câu hỏi tiếp ----
  let chips = [], traTruoc = '', onDinh = 0, chipKhoa = '', chipAn = '', traCuoi = '';
  function xetTraLoi() {
    const dap = cuoi(site.dap);
    // Khoá theo textContent (không đổi khi dòng "»" bị ẩn; innerText thì có đổi → chip bị tính lại mãi).
    const tc = dap ? (dap.textContent || '').trim() : '';
    const khoa = tc ? tc.length + ':' + tc.slice(-80) : '';
    if (khoa !== traTruoc) { traTruoc = khoa; onDinh = 0; chips = []; return; }
    if (!khoa || dangTraLoi()) { onDinh = 0; chips = []; return; }
    if (++onDinh < 1 || chipKhoa === khoa) return;   // đứng yên 2 lần đo liên tiếp mới coi là xong
    let chu = (dap.innerText || tc).trim(), ai = null;
    const tach = G.tachDongGoiY(chu);   // dòng "»" chưa ẩn (tắt ẩn, hoặc dính đoạn khác): bỏ khỏi chữ để luật và bản tóm tắt không dính
    if (tach) chu = tach.conLai;
    if (gy.thongMinh) { const d = timDongGoiY(dap); ai = d ? d.cau : tach ? tach.cau : null; if (ai) ghiDaThay(); }
    const h = cuoi(site.hoi), hoiCuoi = norm(h ? h.textContent : '');
    const sauTomTat = G.LENH.filter((l) => l.tomTat).some((l) => [l.vi.chu, l.enT.chu].some((t) => hoiCuoi.startsWith(norm(t).slice(0, 40))));
    const buocOl = Math.max(0, ...[...dap.querySelectorAll('ol')].map((o) => o.querySelectorAll(':scope > li').length));
    chips = G.goiYTiep({ chu, ai, code: dap.querySelectorAll(KHOI_CODE).length, buoc: Math.max(buocOl, G.demBuoc(chu)), bang: dap.querySelectorAll('table').length },
      { token: s ? s.token : 0, cfg: nguong, ngonNgu: G.doanNgonNgu(hoiCuoi, ngMacDinh()), sauTomTat });
    chipKhoa = khoa; traCuoi = chu;
  }
  // Tab trong ô nhập trống khi đang hiện chip: điền chip đánh dấu Tab (chip điền chữ đầu tiên; không dùng Tab để mở tab mới).
  // Shift/Ctrl/Alt+Tab và Tab lúc không có chip: để trang xử lý như thường.
  let chipHien = false;
  // Kiểu chip: Tab điền chip đầu (không áp cho nút mở chat mới). Kiểu chữ mờ: gợi ý đang hiện mờ, ưu tiên gợi ý theo nội dung
  // hơn "Tóm tắt & mở chat mới"; sau /tomtat thì chữ mờ là "Mở chat mới với bản tóm tắt", Tab mở luôn.
  const kieuMo = () => gy.kieu !== 'chip';
  const chipTab = () => {
    if (!kieuMo()) return chips.findIndex((c) => c.hanhDong !== 'moChatMoi');
    const i = chips.findIndex((c) => c.loai !== 'tomTat');
    return i >= 0 ? i : chips.length ? 0 : -1;
  };
  function tabChip(e) {
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || !chipHien) return;
    const el = timO(); if (!el || !(e.target === el || el.contains(e.target)) || norm(chuO(el))) return;
    const i = chipTab(); if (i < 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    bamChip(chips[i]);
  }
  function bamChip(c) {
    const el = timO(); if (!el) return;
    chipAn = chipKhoa;
    if (c.hanhDong === 'moChatMoi') return moChatMoi(traCuoi);
    dien(el, c.chu);
    ve();
  }

  // ---- Tóm tắt & mở chat mới: chuyển bản tóm tắt qua chrome.storage.local (chỉ trong máy, sống 2 phút) ----
  function moChatMoi(chu) {
    const dau = ngHoiThoai() === 'en' ? "Summary of my previous chat. Let's continue from here:\n\n" : 'Tóm tắt cuộc trò chuyện trước, mình làm tiếp từ đây:\n\n';
    try { chrome.storage.local.set({ matTomTat: { host, chu: dau + chu, t: Date.now() } }); } catch {}
    window.open(site.moi || location.origin, '_blank');
    ve();
  }
  try {
    chrome.storage.local.get('matTomTat').then(({ matTomTat: m }) => {
      if (!m) return;
      const cu = Date.now() - m.t > 120000;
      if (cu) chrome.storage.local.remove('matTomTat');   // quá 2 phút: xoá, không để nội dung chat nằm lại
      if (cu || m.host !== host || site.chat.test(location.pathname)) return;
      chrome.storage.local.remove('matTomTat');
      let lan = 0;
      const h = setInterval(() => {
        const el = timO();
        if (!el && ++lan < 60) return;
        clearInterval(h);
        if (el) dien(el, m.chu); else { try { navigator.clipboard.writeText(m.chu); } catch {} }
      }, 250);
    }).catch(() => {});
  } catch {}

  // ---- Giao diện (Shadow DOM) ----
  // Chỉ ghi DOM khi nội dung/vị trí thật sự đổi: trang chat thật (ChatGPT) có bộ ghi phiên ghi lại MỌI thay đổi DOM,
  // mà ve() chạy theo từng sự kiện scroll (~50 lần/giây lúc AI đang trả lời) → ghi lặp làm tab treo CPU, RAM tăng dần.
  let goc = null, hop = null, cssTruoc = '', htmlTruoc = '';
  function tao() {
    goc = document.createElement('mat-agent-goi-y');
    const sh = goc.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      .hop{font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;color:#e8e8e8}
      .menu,.nhac{background:#1f1f1f;border:1px solid #444;border-radius:10px;box-shadow:0 4px 16px #0006;overflow:hidden}
      .menu{position:relative;max-height:260px;overflow:auto;padding:4px}   /* relative: offsetTop của mục tính trong menu */
      .muc{display:flex;gap:10px;align-items:baseline;padding:6px 10px;border-radius:7px;cursor:pointer}
      .muc b{font:600 12px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#9cf;min-width:90px}
      .muc span{color:#ccc}
      .muc.chon,.muc:hover{background:#2f3b4a}
      .goi{color:#888;font-size:11px;padding:4px 10px 3px}
      .nhac{display:flex;gap:8px;align-items:flex-start;padding:7px 10px;border-left:3px solid #c98a00}
      .nhac span{flex:1}
      .chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
      button{all:unset;cursor:pointer;box-sizing:border-box}
      .chip{background:#1f1f1f;color:#e8e8e8;border:1px solid #555;border-radius:999px;padding:4px 12px;box-shadow:0 1px 4px #0004}
      .chip:hover{border-color:#9cf;color:#fff}
      .chip.ai{max-width:100%;white-space:normal}
      .chip[data-phim]{border-color:#6a8db0}
      .chip[data-phim]::after{content:attr(data-phim);margin-left:8px;padding:0 5px;border:1px solid #666;border-radius:4px;font-size:10px;color:#aaa}
      .x{color:#888;padding:2px 6px;font-size:12px}
      .x:hover{color:#fff}
    </style><div class="hop"></div>`;
    hop = sh.querySelector('.hop');
    // mousedown + preventDefault: không lấy mất con trỏ khỏi ô nhập
    hop.addEventListener('mousedown', (e) => {
      const t = e.target.closest('[data-i],[data-an],[data-c],[data-tat]'); if (!t) return;
      e.preventDefault();
      if (t.dataset.i !== undefined && menu) chonLenh(menu.ds[+t.dataset.i]);
      else if (t.dataset.an) { anNhac.add(t.dataset.an); ve(); }
      else if (t.dataset.c !== undefined) bamChip(chips[+t.dataset.c]);
      else if (t.dataset.tat) { chipAn = chipKhoa; tam = null; ve(); }
    });
    document.documentElement.appendChild(goc);
    cssTruoc = htmlTruoc = '';
  }
  const AN = 'all:initial;display:none';
  function datCss(css) { if (css !== cssTruoc) { goc.style.cssText = css; cssTruoc = css; } }
  function an() { if (goc) datCss(AN); }
  const dangHien = () => (!!goc && cssTruoc !== AN && goc.isConnected) || moHien();

  // ---- Chữ mờ trong ô nhập (như Claude Code) ----
  // Lớp phủ không nhận chuột, đặt đúng chỗ chữ đầu tiên của ô, cùng phông/màu, mờ đi; gõ bất kỳ chữ nào là ẩn (ô không còn trống).
  // Chữ giữ chỗ của trang ("Hỏi Gemini", "Reply to Claude…") bị làm trong suốt bằng CSS theo sites.js (giuCho), chỉ khi đang hiện chữ mờ;
  // selector trượt thì lớp phủ có nền cùng màu ô nhập che đi (chừa 2px bên trái cho con trỏ nhấp nháy).
  let mo = null, moCss = '', moChu = '', moStyle = null;
  const MO_AN = 'all:initial;display:none';
  const moHien = () => !!mo && moCss !== MO_AN && mo.isConnected;
  function datGiuCho(bat) {
    const h = document.documentElement;
    if (bat === h.hasAttribute('data-mat-chu-mo')) return;
    if (bat) {
      if (!moStyle || !moStyle.isConnected) {
        moStyle = document.createElement('style');
        moStyle.textContent = [...(site.giuCho || []), 'textarea::placeholder'].map((sel) => `html[data-mat-chu-mo] ${sel}`).join(',\n') + '{color:transparent!important}';
        (document.head || h).appendChild(moStyle);
      }
      h.setAttribute('data-mat-chu-mo', '');
    } else h.removeAttribute('data-mat-chu-mo');
  }
  function nenCua(e) {
    for (let x = e; x && x.nodeType === 1; x = x.parentElement) {
      const b = getComputedStyle(x).backgroundColor;
      if (b && b !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(b)) return b;
    }
    return 'transparent';
  }
  function anMo() { if (mo && moCss !== MO_AN) { mo.style.cssText = moCss = MO_AN; } datGiuCho(false); }
  function veMo(el, c) {
    if (!mo || !mo.isConnected) {
      mo = document.createElement('mat-agent-chu-mo');
      const sh = mo.attachShadow({ mode: 'open' });
      sh.innerHTML = `<style>
        .g{display:flex;align-items:center;gap:8px;height:100%;white-space:nowrap;overflow:hidden}
        .t{overflow:hidden;text-overflow:ellipsis;opacity:.5}
        .k{flex:none;font:600 10px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 5px;border:1px solid currentColor;border-radius:4px;opacity:.4}
      </style><div class="g"><span class="t"></span><span class="k">Tab</span></div>`;
      document.documentElement.appendChild(mo);
      moCss = moChu = '';
    }
    const dich = el.tagName === 'TEXTAREA' ? el : el.querySelector('p') || el;
    const r = dich.getBoundingClientRect(), ro = el.getBoundingClientRect(), cs = getComputedStyle(dich);
    const trai = r.left + (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.borderLeftWidth) || 0) + 2;
    const tren = r.top + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.borderTopWidth) || 0);
    const cao = cs.lineHeight === 'normal' ? Math.round(parseFloat(cs.fontSize) * 1.4) + 'px' : cs.lineHeight;
    const rong = Math.max(80, Math.min(ro.right, innerWidth) - trai - 8);
    const css = `all:initial;position:fixed;z-index:2147483645;pointer-events:none;left:${trai}px;top:${tren}px;width:${rong}px;height:${cao};` +
      `font:${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize}/${cao} ${cs.fontFamily};color:${cs.color};background:${nenCua(el)}`;
    if (css !== moCss) { mo.style.cssText = moCss = css; }
    const chu = c.hanhDong === 'moChatMoi' ? c.nhan : (c.chu || c.nhan).replace(/\s+/g, ' ').trim();
    if (chu !== moChu) { mo.shadowRoot.querySelector('.t').textContent = moChu = chu; mo.shadowRoot.querySelector('.g').title = chu; }
    datGiuCho(true);
  }

  function ve() {
    chipHien = false;
    if (!chromeOk()) { anMo(); return an(); }
    const el = timO();
    if (!el) { anMo(); return an(); }
    const t = chuO(el), trong = !norm(t);
    const conTam = tam && Date.now() < tam.het ? tam : null;
    const nhac = !menu && !conTam ? nhacHienTai(t) : null;
    const coChip = !menu && !conTam && trong && gy.chip && chips.length && chipAn !== chipKhoa;
    const iMo = coChip && kieuMo() ? chipTab() : -1;
    if (iMo >= 0) { chipHien = true; veMo(el, chips[iMo]); } else anMo();
    if (!menu && !conTam && !nhac && !(coChip && !kieuMo())) return an();
    if (!goc || !goc.isConnected) tao();
    const r = khungCua(el).getBoundingClientRect();
    const w = Math.max(260, Math.min(r.width, innerWidth - 16));
    datCss(`all:initial;position:fixed;z-index:2147483645;left:${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px;bottom:${Math.max(8, innerHeight - r.top + 6)}px;width:${w}px`);
    let html;
    if (menu) {
      const tenUi = (l) => kichHoat() + (uiNg() === 'en' ? l.en : l.ten);
      html = `<div class="menu">${menu.ds.map((l, i) => `<div class="muc${i === menu.chon ? ' chon' : ''}" data-i="${i}"><b>${esc(tenUi(l))}</b><span>${esc(G.noiDung(l, uiNg()).mo || '')}</span></div>`).join('')
        }<div class="goi">${esc(menu.ds.length ? M('menuKeys') : M('menuNone'))}</div></div>`;
      if (html === htmlTruoc) return;
      hop.innerHTML = htmlTruoc = html;
      // Tự cuộn trong menu (không dùng scrollIntoView: nó cuộn cả trang chat)
      const c = hop.querySelector('.chon'), m = hop.querySelector('.menu');
      if (c && m) { if (c.offsetTop < m.scrollTop) m.scrollTop = c.offsetTop; else if (c.offsetTop + c.offsetHeight > m.scrollTop + m.clientHeight) m.scrollTop = c.offsetTop + c.offsetHeight - m.clientHeight; }
      return;
    } else if (conTam) {
      html = `<div class="nhac"><span>${esc(conTam.chu)}</span><button class="x" data-tat="1">✕</button></div>`;
    } else if (nhac) {
      html = `<div class="nhac"><span>💡 ${esc(nhac.chu)}</span><button class="x" data-an="${esc(nhac.loai)}" title="${esc(M('hintHide'))}">✕</button></div>`;
    } else {
      const iTab = chipTab();
      chipHien = true;
      const tieuDe = (c, i) => [c.loai === 'ai' && c.chu !== c.nhan ? c.chu : '', i === iTab ? M('chipTab') : ''].filter(Boolean).join('\n');
      html = `<div class="chips">${chips.map((c, i) => `<button class="chip${c.loai === 'ai' ? ' ai' : ''}" data-c="${i}"${i === iTab ? ' data-phim="Tab"' : ''}${tieuDe(c, i) ? ` title="${esc(tieuDe(c, i))}"` : ''}>${esc(c.nhan)}</button>`).join('')
        }<button class="x" data-tat="1" title="${esc(M('chipHide'))}">✕</button></div>`;
    }
    if (html !== htmlTruoc) hop.innerHTML = htmlTruoc = html;
  }

  // ---- Nhịp ----
  let duong = location.pathname, khung = 0;
  const veSau = () => { if (khung) return; khung = setTimeout(() => { khung = 0; ve(); }, 16); };   // setTimeout: rAF không chạy khi tab ẩn
  document.addEventListener('input', () => { xetMenu(); veSau(); }, true);
  document.addEventListener('paste', () => setTimeout(() => { xetMenu(); ve(); }, 50), true);
  addEventListener('resize', veSau);
  addEventListener('scroll', () => { if (dangHien()) veSau(); }, true);   // đang ẩn thì cuộn không đổi gì: khỏi đo lại
  (globalThis.__matNghe = globalThis.__matNghe || []).push((kq) => {   // do.js gọi mỗi 2 giây
    s = kq;
    if (location.pathname !== duong) { duong = location.pathname; anNhac = new Set(); chips = []; traTruoc = ''; chipKhoa = ''; chipAn = ''; menu = null; }
    anDongMoiTraLoi(); xetTraLoi(); xetMenu(); ve();
  });
})();
