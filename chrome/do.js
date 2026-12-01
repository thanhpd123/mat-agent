// Mắt Agent cho chat web: content script. Đọc chữ trên trang chat (chỉ trong máy), ước lượng độ dài,
// hiện nút nhỏ góc phải + gửi cảnh báo cho nen.js để bắn thông báo. Không gửi dữ liệu ra ngoài.
(function () {
  'use strict';
  const host = globalThis.__matHost || location.hostname;   // __matHost: chỉ dùng khi chạy thử
  const site = globalThis.MatSites && globalThis.MatSites[host];
  const L = globalThis.MatLuat;
  if (!site || !L || globalThis.__matDangChay) return;
  globalThis.__matDangChay = true;

  const MAU = { ok: '#3a7d44', vang: '#c98a00', do: '#c0392b', loi: '#777' };
  let cfg = { ...L.MAC_DINH };
  let duongDan = '', batDau = 0, mocTruoc = '', nen = null;   // nen = các luật đã đúng sẵn khi mở hội thoại (không thông báo)
  let daGui = new Set(), badgeTruoc = '', moBang = false, ketQua = null;

  const chromeOk = () => { try { return !!(chrome && chrome.runtime && chrome.runtime.id); } catch { return false; } };
  const gui = (m) => { if (!chromeOk()) return; try { chrome.runtime.sendMessage(m).catch(() => {}); } catch {} };

  try {
    chrome.storage.sync.get('nguong').then((r) => { cfg = { ...L.MAC_DINH, ...(r.nguong || {}) }; ve(); }).catch(() => {});
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'sync' && ch.nguong) { cfg = { ...L.MAC_DINH, ...(ch.nguong.newValue || {}) }; ve(); }
    });
  } catch {}

  // Lấy selector đầu tiên có kết quả; bỏ phần tử nằm lồng trong phần tử khác cùng loại (tránh đếm 2 lần).
  function tim(ds) {
    for (const sel of ds) {
      let els;
      try { els = [...document.querySelectorAll(sel)]; } catch { continue; }
      if (els.length) return { sel, els: els.length > 400 ? els : els.filter((e) => !els.some((o) => o !== e && o.contains(e))) };
    }
    return { sel: null, els: [] };
  }
  function oNhap() {
    for (const sel of site.o) {
      let els;
      try { els = document.querySelectorAll(sel); } catch { continue; }
      for (const e of els) if (e.offsetParent !== null) return e.value != null && e.tagName === 'TEXTAREA' ? e.value : e.innerText || '';
    }
    return '';
  }

  function doTrang() {
    const hoi = tim(site.hoi), dap = tim(site.dap), tep = tim(site.tep);
    let token = 0;
    for (const e of hoi.els) token += L.uocToken(e.textContent);
    for (const e of dap.els) token += L.uocToken(e.textContent);
    const s = { site, token, hoi: hoi.els.length, dap: dap.els.length, tep: tep.els.length, dan: L.uocToken(oNhap()),
      sel: { hoi: hoi.sel, dap: dap.sel, tep: tep.sel } };
    const laChat = site.chat.test(location.pathname);
    const coChu = (document.querySelector('main') || document.body).textContent.length > 800;
    s.loiDoc = laChat && !s.hoi && !s.dap && coChu && Date.now() - batDau > 15000;
    s.canhBao = s.loiDoc ? [] : L.danhGia(s, cfg);
    return s;
  }

  function tick() {
    if (!chromeOk()) { clearInterval(hen); return; }
    if (location.pathname !== duongDan) {               // đổi hội thoại (trang 1 khung, không tải lại)
      duongDan = location.pathname; batDau = Date.now(); mocTruoc = ''; nen = null; daGui = new Set();
    }
    if (document.hidden && ketQua) return;
    const s = doTrang();
    ketQua = s;
    // Mốc nền: lúc trang vừa tải xong (số liệu đứng yên 2 lần đo, sau ≥3 giây). Luật đúng sẵn lúc đó không thông báo.
    const moc = `${s.hoi}|${s.dap}|${s.tep}|${s.token}`;
    if (!nen && Date.now() - batDau > 3000 && moc === mocTruoc) nen = new Set(s.canhBao.map((c) => c.loai));
    mocTruoc = moc;
    if (nen && cfg.bao) {
      for (const c of s.canhBao) {
        if (c.songTrenTrang || nen.has(c.loai) || daGui.has(c.loai)) continue;
        daGui.add(c.loai);
        gui({ loai: 'bao', khoa: `${host}${duongDan}:${c.loai}`, muc: c.muc,
          tieuDe: `⚠ ${site.ten} · ${(document.title || '').replace(/\s*[-|–]\s*(Claude|ChatGPT|Gemini).*$/i, '').slice(0, 60)}`, chu: c.chu });
      }
    }
    ve();
  }

  function mucCua(s) {
    if (!s) return 'ok';
    if (s.loiDoc) return 'loi';
    if (s.canhBao.some((c) => c.muc === 'do')) return 'do';
    return s.canhBao.length ? 'vang' : 'ok';
  }

  // ---- Giao diện trên trang (Shadow DOM để không lẫn CSS của trang) ----
  let goc = null, nut = null, bang = null;
  function taoGiaoDien() {
    goc = document.createElement('mat-agent-web');
    goc.style.cssText = 'all:initial;position:fixed;right:10px;bottom:96px;z-index:2147483646';
    const sh = goc.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      .nut,.bang{font:12px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,"DejaVu Sans Mono",monospace}  /* không đặt ở :host: all:initial trên thẻ gốc đè mất */
      .nut{display:flex;align-items:center;gap:6px;cursor:pointer;color:#fff;border-radius:12px;padding:3px 9px;opacity:.82;box-shadow:0 1px 4px #0004;user-select:none;white-space:nowrap}
      .nut:hover{opacity:1}
      .bang{position:absolute;right:0;bottom:30px;width:330px;max-height:60vh;overflow:auto;background:#1c1c1c;color:#ddd;border:1px solid #444;border-radius:8px;padding:10px 12px;box-shadow:0 4px 16px #0008}
      .bang[hidden]{display:none}
      .so{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;margin:6px 0}
      .so b{color:#fff;font-weight:600}
      .cb{border-left:3px solid;padding:4px 8px;margin:6px 0;background:#262626;border-radius:0 4px 4px 0}
      .ghi{color:#888;font-size:11px;margin-top:8px}
      .dong{display:flex;gap:8px;margin-top:8px}
      button{all:unset;cursor:pointer;color:#9cf;font-size:11px}
      h4{margin:0;font-size:12px;color:#fff}
    </style><div class="bang" hidden></div><div class="nut" title="Mắt Agent: độ dài hội thoại (ước lượng)"></div>`;
    nut = sh.querySelector('.nut'); bang = sh.querySelector('.bang');
    nut.addEventListener('click', () => { moBang = !moBang; ve(); });
    bang.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.l === 'tuy') gui({ loai: 'tuyChon' });
      if (b.dataset.l === 'an') { moBang = false; ve(); }
      if (b.dataset.l === 'bao' && ketQua) { const k = ketQua; gui({ loai: 'baoLoi', s: { ten: site.ten, token: k.token, hoi: k.hoi, dap: k.dap, tep: k.tep, loiDoc: k.loiDoc, sel: k.sel } }); }
    });
    document.documentElement.appendChild(goc);
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function ve() {
    const s = ketQua, muc = mucCua(s);
    // Biểu tượng tiện ích chỉ hiện "?" khi đọc trang lỗi; số token dễ hiểu nhầm (đã có ở nút trên trang).
    const chuBadge = s && s.loiDoc ? '?' : '';
    const khoaBadge = chuBadge + muc;
    if (khoaBadge !== badgeTruoc) { badgeTruoc = khoaBadge; gui({ loai: 'badge', text: chuBadge, mau: MAU[muc] }); }

    if (!cfg.huyHieu) { if (goc) goc.style.display = 'none'; return; }
    if (!s) return;
    if (!goc || !goc.isConnected) taoGiaoDien();
    goc.style.display = '';
    nut.style.background = MAU[muc];
    nut.textContent = s.loiDoc ? '👁 ? không đọc được trang' :
      `👁 ≈${L.k(s.token)} · ${s.hoi} hỏi${s.tep ? ` · ${s.tep} tệp` : ''}${s.canhBao.length ? ` · ⚠${s.canhBao.length}` : ''}`;
    bang.hidden = !moBang;
    if (!moBang) return;
    const cb = s.canhBao.map((c) => `<div class="cb" style="border-color:${MAU[c.muc]}">${esc(c.chu)}</div>`).join('');
    const loi = s.loiDoc ? `<div class="cb" style="border-color:${MAU.loi}">Không tìm thấy tin nhắn nào trên trang ${esc(site.ten)}. Có thể trang vừa đổi giao diện: cần sửa selector trong <b>chrome/sites.js</b>.</div>` : '';
    bang.innerHTML = `<h4>Mắt Agent · ${esc(site.ten)}</h4>
      <div class="so"><span>Độ dài</span><b>≈ ${L.k(s.token)} token</b><span>Bạn hỏi</span><b>${s.hoi}</b>
      <span>AI đáp</span><b>${s.dap}</b><span>Tệp/ảnh</span><b>${s.tep}</b>${s.dan ? `<span>Ô nhập</span><b>≈ ${L.k(s.dan)} token</b>` : ''}</div>
      ${loi}${cb || (s.loiDoc ? '' : '<div class="ghi">Chưa có gì đáng lo.</div>')}
      <div class="ghi">Ước lượng từ chữ đang hiện trên trang (≈ 4 ký tự/token, chữ có dấu tính gấp đôi), không phải số token thật; ảnh/tệp không tính. Trang chỉ tải 1 phần lịch sử thì số thấp hơn thực tế. Không gửi dữ liệu đi đâu.</div>
      <div class="ghi">Đọc bằng: ${esc(s.sel.hoi || '—')} · ${esc(s.sel.dap || '—')} · ${esc(s.sel.tep || '—')}</div>
      <div class="dong"><button data-l="tuy">Ngưỡng / tắt</button><button data-l="bao" title="Mở Issue trên GitHub, chỉ kèm số đếm + selector, không kèm nội dung chat">Báo đọc sai</button><button data-l="an">Đóng</button></div>`;
  }

  let henGo = 0;
  document.addEventListener('input', () => { clearTimeout(henGo); henGo = setTimeout(tick, 400); }, true);
  document.addEventListener('paste', () => { clearTimeout(henGo); henGo = setTimeout(tick, 400); }, true);
  const hen = setInterval(tick, 2000);
  tick();
})();
