'use strict';
const $ = (s) => document.querySelector(s);
const { t, apply: applyI18n } = globalThis.MatI18n;
applyI18n(document);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// ---------- Mã truy cập: lấy từ link ?t=..., rồi xoá khỏi thanh địa chỉ ----------
let token = new URLSearchParams(location.search).get('t');
if (token) { store.set('token', token); history.replaceState(null, '', location.pathname + location.hash); }
else token = store.get('token', '');

const log = $('#log');
const LABELS = { user: t('lab.user'), think: t('lab.think'), text: t('lab.text'), sys: t('lab.sys'), result: t('lab.result'), edit: t('lab.edit') };
const MAX_ROWS = 4000;
const QUIET = /^(Read|Grep|Glob|LS|ToolSearch|TodoWrite|TaskCreate|TaskUpdate|TaskList|TaskGet|Skill|WebSearch|BashOutput|Monitor)$/; // việc lặt vặt: mờ đi
let sessions = [], current = null, es = null, toolRows = new Map(), newCount = 0, lastRow = null;

async function api(p) {
  const r = await fetch(p, { headers: { 'x-token': token }, cache: 'no-store' });
  if (r.status === 401) { showLogin(); throw new Error('401'); }
  return r.json();
}
function showLogin() { $('#login').hidden = false; log.hidden = true; $('#top').hidden = true; }
$('#loginForm').addEventListener('submit', (e) => {
  e.preventDefault(); token = $('#tokenInput').value.trim(); store.set('token', token);
  $('#login').hidden = true; log.hidden = false; $('#top').hidden = false; refreshSessions(true);
});

// ---------- Bộ lọc ----------
const hidden = new Set(store.get('hidden', ['sys']));
for (const cb of document.querySelectorAll('#filters input[data-k]')) {
  cb.checked = !hidden.has(cb.dataset.k);
  cb.addEventListener('change', () => { cb.checked ? hidden.delete(cb.dataset.k) : hidden.add(cb.dataset.k); store.set('hidden', [...hidden]); applyFilters(); });
}
function applyFilters() { for (const k of Object.keys(LABELS).concat('tool')) log.classList.toggle('hide-' + k, hidden.has(k)); }
applyFilters();
$('#btnFilter').addEventListener('click', () => { const f = $('#filters'); f.hidden = !f.hidden; $('#btnFilter').setAttribute('aria-expanded', String(!f.hidden)); });
const follow = $('#follow');
follow.checked = store.get('follow', true);
follow.addEventListener('change', () => store.set('follow', follow.checked));

// ---------- Hiển thị ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (s) => esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
const hhmm = (ts) => { const d = ts ? new Date(ts) : null; return d && !isNaN(d) ? d.toTimeString().slice(0, 5) : ''; };
const ago = (ms) => { const s = (Date.now() - ms) / 1000; return s < 60 ? t('ago.now') : s < 3600 ? t('ago.min', Math.floor(s / 60)) : s < 86400 ? t('ago.hour', Math.floor(s / 3600)) : t('ago.day', Math.floor(s / 86400)); };
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
function clampable(e, short) {
  const on = () => { e.classList.add('clamp'); if (short) e.classList.add('short'); e.addEventListener('click', () => { if (!getSelection().toString()) e.classList.toggle('open'); }); };
  if (short) return on();
  requestAnimationFrame(() => { if (e.scrollHeight > 9 * 20) on(); });
}

function diffHtml(d) {
  const o = d.old ? d.old.split('\n') : [], n = d.new ? d.new.split('\n') : [];
  return `<details><summary>${t('diff.view')}  <span class="plus">+${n.length}</span> <span class="minus">−${o.length}</span></summary><div class="diff">` +
    o.map((l) => `<div class="d">- ${esc(l)}</div>`).join('') + n.map((l) => `<div class="a">+ ${esc(l)}</div>`).join('') + '</div></details>';
}
function resultHtml(e) {
  const txt = e.text || t('empty.result');
  const first = txt.split('\n').find((l) => l.trim()) || t('empty.result');
  const n = txt.split('\n').length;
  return { head: `↳ ${esc(first.slice(0, 160))}${n > 1 ? `  <span class="sub">${t('lines', n)}</span>` : ''}`, full: txt };
}
function attachResult(box, e) {
  const r = resultHtml(e);
  const div = el('div', 'res' + (e.error ? ' err' : ''), r.head);
  div.addEventListener('click', () => {
    const pre = div.querySelector('pre');
    if (pre) pre.remove(); else div.appendChild(el('pre', '', esc(r.full)));
  });
  box.appendChild(div);
}

// ---------- Chế độ gọn: gộp các bước công cụ thành 1 khối "n bước", chỉ ghi ý định bằng chữ ----------
const gonBox = $('#gon');
let gon = store.get('gon', true), group = null, toolGroup = new Map();
gonBox.checked = gon;
gonBox.addEventListener('change', () => { gon = gonBox.checked; store.set('gon', gon); if (current) openSession(current); });
function toolName(n) {
  const m = String(n).match(/^mcp__(.+?)__(.+)$/);
  if (!m) return n;
  const srv = m[1].replace(/^claude_ai_/, '').replace(/^plugin_[^_]+_/, '').replace(/^claude-in-chrome$/, 'Chrome');
  return `${srv}: ${m[2].replace(/[_-]+/g, ' ')}`;
}
const baseName = (s) => String(s).split('  ')[0].split(/[\/\\]/).pop();
function stepLabel(e) {
  const m = String(e.main || '');
  switch (e.name) {
    case 'Bash': return e.sub ? { text: e.sub } : { text: t('step.cmd'), quiet: true };
    case 'Read': return { text: t('step.read', baseName(m)), quiet: true };
    case 'Grep': return { text: t('step.grep', m.split('  ')[0]), quiet: true };
    case 'Glob': return { text: t('step.glob', m.split('  ')[0]), quiet: true };
    case 'Edit': case 'MultiEdit': case 'NotebookEdit': return { text: t('step.edit', baseName(m)), edit: true };
    case 'Write': return { text: t('step.write', baseName(m)), edit: true };
    case 'Agent': case 'Task': return { text: t('step.agent', m.split('  ')[0]) };
    case 'WebFetch': { let h = m; try { h = new URL(m).host; } catch {} return { text: t('step.webfetch', h) }; }
    case 'WebSearch': return { text: t('step.websearch', m) };
    case 'TodoWrite': return { text: t('step.todo'), quiet: true };
    case 'ToolSearch': return { text: t('step.toolsearch'), quiet: true };
    case 'Skill': return { text: t('step.skill', m.split(' ')[0]) };
    default: return { text: toolName(e.name), quiet: /^mcp__/.test(e.name) };
  }
}
function newGroup(ts) {
  const row = el('div', 'row k-steps');
  row.appendChild(el('span', 'time', hhmm(ts)));
  row.appendChild(el('span', 'lab', esc(t('lab.steps'))));
  const body = el('div', 'body');
  const head = el('button', 'steps-head');
  const steps = el('div', 'steps');
  const detail = el('div', 'steps-detail'); detail.hidden = true;
  body.append(steps, head, detail); row.appendChild(body);
  const g = { row, head, steps, detail, n: 0, err: 0, lastQuiet: null };
  head.addEventListener('click', () => { detail.hidden = !detail.hidden; paintHead(g); });
  return g;
}
function paintHead(g) {
  g.head.textContent = `${g.detail.hidden ? t('steps.show') : t('steps.hide')} ${t('steps.count', g.n, g.err)}`;
  g.head.classList.toggle('bad', g.err > 0);
}
function render(e) {
  if (!gon) return renderRow(e);
  if (e.kind === 'result') {
    const host = toolRows.get(e.id);
    if (host) { attachResult(host, e); const g = toolGroup.get(e.id); if (g && e.error) { g.err++; paintHead(g); } return null; }
    return null;
  }
  if (e.kind === 'think' && e.hidden) return null;
  if (e.kind === 'sys') return renderRow(e);
  if (e.kind !== 'tool' && e.kind !== 'edit') { group = null; return renderRow(e); }
  let out = null;
  if (!group) { group = newGroup(e.ts); out = group.row; }
  const g = group;
  const r = renderRow(e); if (r) g.detail.appendChild(r);
  toolGroup.set(e.id, g);
  g.n++;
  const s = stepLabel(e);
  if (s.quiet && g.lastQuiet) g.lastQuiet.textContent += ', ' + s.text;
  else {
    const line = el('div', 'step' + (s.quiet ? ' q' : '') + (s.edit ? ' e' : ''));
    line.textContent = s.text; g.steps.appendChild(line);
    g.lastQuiet = s.quiet ? line : null;
  }
  paintHead(g);
  return out;
}

function renderRow(e) {
  if (e.kind === 'result') {
    const host = toolRows.get(e.id);
    if (host) { attachResult(host, e); return null; }
  }
  if (e.kind === 'think' && e.hidden) return null; // suy nghĩ không được lưu: bỏ, khỏi chiếm chỗ
  const quiet = (e.kind === 'tool' && QUIET.test(e.name)) || (e.name === 'Bash' && !e.sub);
  const row = el('div', 'row k-' + e.kind + (quiet ? ' quiet' : ''));
  row.appendChild(el('span', 'time', hhmm(e.ts)));
  const label = e.kind === 'tool' ? toolName(e.name) : LABELS[e.kind] || e.kind;
  const lab = el('span', 'lab', esc(label)); lab.title = e.name || label;
  row.appendChild(lab);
  const body = el('div', 'body');
  if (e.kind === 'tool' || e.kind === 'edit') {
    // Bash có mô tả: mô tả (ý định của agent) nổi bật, lệnh thật mờ 1 dòng, bấm để xem đủ.
    if (e.name === 'Bash' && e.sub) body.appendChild(el('div', 'intent', esc(e.sub)));
    const main = el('div', e.name === 'Bash' ? 'main-cmd' + (e.sub ? ' cmd-dim' : '') : '', esc(e.main));
    body.appendChild(main);
    if (e.name === 'Bash' && e.sub) main.addEventListener('click', () => { if (!getSelection().toString()) main.classList.toggle('open'); });
    else if (e.main.length > 220 || e.main.split('\n').length > 3) clampable(main, true);
    if (e.sub && e.name !== 'Bash') body.appendChild(el('div', 'sub', esc(e.sub)));
    if (e.diff) body.insertAdjacentHTML('beforeend', diffHtml(e.diff));
    if (e.detail) body.insertAdjacentHTML('beforeend', `<details><summary>${t('detail')}</summary><pre>${esc(e.detail)}</pre></details>`);
    toolRows.set(e.id, body);
  } else if (e.kind === 'result') {
    attachResult(body, e);
  } else if (e.hidden) {
    body.textContent = t('think.hidden');
  } else {
    const txt = el('div', '', md(e.text));
    body.appendChild(txt);
    if (e.kind !== 'text' && e.kind !== 'user') clampable(txt);
  }
  row.appendChild(body);
  return row;
}

const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;
function addEvents(events, initial) {
  const stick = initial || atBottom();
  const frag = document.createDocumentFragment();
  let added = 0;
  for (const e of events) { const r = render(e); if (r) { frag.appendChild(r); lastRow = r; added++; } }
  log.appendChild(frag);
  while (log.childElementCount > MAX_ROWS) log.firstElementChild.remove();
  if (stick) scrollEnd();
  else if (added) { newCount += added; $('#newCount').textContent = newCount; $('#newBtn').hidden = false; }
}
function scrollEnd() { window.scrollTo(0, document.documentElement.scrollHeight); newCount = 0; $('#newBtn').hidden = true; }
$('#newBtn').addEventListener('click', scrollEnd);
window.addEventListener('scroll', () => { if (atBottom()) { newCount = 0; $('#newBtn').hidden = true; } }, { passive: true });

// ---------- Sức khoẻ phiên (token, lượt, cảnh báo dùng AI sai cách) ----------
const kfmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);
function renderHealth(h) {
  const box = $('#health');
  if (!h.calls) { box.hidden = true; return; }
  const lv = h.ctx > h.ctxDo ? 'do' : h.ctx > h.ctxVang ? 'vang' : '';
  const pct = Math.min(100, Math.round((h.ctx / h.ctxDo) * 100));
  const bad = h.alerts.some((a) => a.level === 'do');
  $('#hBtn').innerHTML =
    `<span title="${esc(t('h.ctxTitle', kfmt(h.ctxVang), kfmt(h.ctxDo)))}">${t('h.ctx')} <b>${kfmt(h.ctx)}</b> <span class="meter"><i class="${lv}"></i></span></span>` +
    `<span title="${esc(t('h.callsTitle'))}">${t('h.calls', h.calls, h.prompts)}</span>` +
    `<span title="${esc(t('h.totalTitle'))}">~<b>${kfmt(h.total)}</b> ${t('h.tokens')}</span>` +
    (h.sub ? `<span><b>${h.sub}</b> ${t('h.sub')}</span>` : '') +
    (h.browser ? `<span><b>${h.browser}</b> ${t('h.browser')}</span>` : '') +
    (h.alerts.length ? `<span class="warn${bad ? ' do' : ''}">${t('h.alerts', h.alerts.length)}</span>` : `<span>${t('h.ok')}</span>`);
  $('#hBtn').querySelector('.meter i').style.width = pct + '%';   // gán qua JS: CSP không cho style="" nội tuyến
  $('#hList').replaceChildren(...h.alerts.map((a) => el('li', a.level, `<span class="t">${hhmm(a.ts)}</span>${esc(a.text)}`)));
  box.hidden = false;
}
$('#hBtn').addEventListener('click', () => {
  const l = $('#hList'); if (!l.children.length) return;
  l.hidden = !l.hidden; $('#hBtn').setAttribute('aria-expanded', String(!l.hidden));
});

// Bấm "Xem phiên" ở thông báo màn hình → mở link có #s=<id>
function hashSession() { const m = location.hash.match(/^#s=([0-9a-f-]{36})$/); return m ? m[1] : null; }
window.addEventListener('hashchange', () => {
  const id = hashSession(); if (!id) return;
  follow.checked = false; store.set('follow', false);
  history.replaceState(null, '', location.pathname); openSession(id);
});

// ---------- Kết nối ----------
function setStatus(text, cls) { const s = $('#status'); s.textContent = text; s.className = 'status ' + (cls || ''); }
function clearLog() { log.replaceChildren(); toolRows = new Map(); toolGroup = new Map(); group = null; lastRow = null; newCount = 0; $('#newBtn').hidden = true; }
function openSession(id) {
  if (es) es.close();
  current = id; store.set('session', id);
  $('#session').value = id;
  clearLog(); setStatus(t('st.opening')); $('#health').hidden = true; $('#fmt').hidden = true; $('#hList').hidden = true; $('#hBtn').setAttribute('aria-expanded', 'false');
  let initial = true;
  es = new EventSource(`/api/stream?id=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`);
  es.onopen = () => { clearLog(); initial = true; };   // kết nối lại thì trạm gửi lại từ đầu
  es.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.reset) clearLog();
    if (d.events) addEvents(d.events, initial);
    if (d.ready) { initial = false; scrollEnd(); setStatus(t('st.live'), 'live'); }
    if (d.health) renderHealth(d.health);
    if ('format' in d) { $('#fmt').textContent = d.format ? '⚠ ' + d.format : ''; $('#fmt').hidden = !d.format; }
    if (d.error) setStatus(d.error, 'bad');
  };
  es.onerror = () => setStatus(t('st.lost'), 'bad');
}
function fillSelect() {
  const sel = $('#session');
  sel.replaceChildren(...sessions.map((s) => {
    const o = document.createElement('option'); o.value = s.id;
    o.textContent = `${s.active ? "●" : "○"} ${s.warn ? `⚠${s.warn} ` : ""}${s.agent && s.agent !== "claude" ? s.agent + " · " : ""}${s.project} · ${s.title || s.id.slice(0, 8)} · ${ago(s.mtime)}`;
    o.title = s.cwd; return o;
  }));
  if (current) sel.value = current;
}
async function refreshSessions(first) {
  try { sessions = await api('/api/sessions'); } catch { return; }
  $('#empty').hidden = sessions.length > 0;
  fillSelect();
  if (!sessions.length) return;
  if (first) {
    for (const s of sessions) known.add(s.id);
    const saved = store.get('session', null), wanted = hashSession();
    if (wanted) { follow.checked = false; store.set('follow', false); history.replaceState(null, '', location.pathname); }
    const pick = wanted || (follow.checked || !sessions.some((s) => s.id === saved) ? sessions[0].id : saved);
    return openSession(pick);
  }
  // Chỉ tự chuyển khi có phiên MỚI mở, hoặc phiên đang xem đã dừng mà phiên khác đang chạy.
  // (Không chuyển qua lại giữa hai agent cùng chạy song song.)
  const fresh = sessions.find((s) => s.active && !known.has(s.id));
  const cur = sessions.find((s) => s.id === current);
  for (const s of sessions) known.add(s.id);
  if (!follow.checked) return;
  if (fresh && fresh.id !== current) openSession(fresh.id);
  else if ((!cur || !cur.active) && sessions[0].active && sessions[0].id !== current) openSession(sessions[0].id);
}
const known = new Set();
$('#session').addEventListener('change', (e) => { follow.checked = false; store.set('follow', false); openSession(e.target.value); });

if (!token) showLogin(); else refreshSessions(true);

// Có bản mới (trạm hỏi GitHub ≤ 1 lần/ngày; tắt: --khong-kiem-ban-moi). Bấm ✕ thì ẩn tới bản sau.
async function checkUpdate() {
  if (!token) return;
  let i; try { i = await api('/api/info'); } catch { return; }
  const b = i.banMoi, el = $('#banMoi');
  if (!b || store.get('anBan') === b.ban) { el.hidden = true; return; }
  el.replaceChildren();
  const a = document.createElement('a');
  a.href = b.url; a.target = '_blank'; a.rel = 'noopener';
  a.textContent = t('update.text', b.ban, i.version);
  const x = document.createElement('button');
  x.className = 'btn'; x.textContent = '✕'; x.title = t('update.hide');
  x.addEventListener('click', () => { store.set('anBan', b.ban); el.hidden = true; });
  el.append(a, x); el.hidden = false;
}
setTimeout(checkUpdate, 15000);
setInterval(checkUpdate, 3600 * 1000);
setInterval(() => { if (token && !document.hidden) refreshSessions(false); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && token) refreshSessions(false); });

if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
