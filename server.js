#!/usr/bin/env node
// Mắt Agent — trạm nhỏ đọc nhật ký Claude Code / agy và phát trực tiếp lên giao diện web.
// Không dùng thư viện ngoài. Chạy: mat-agent [--lan] [--port 4321] | mat-agent cai-dat | mat-agent go-cai-dat
'use strict';
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const { Tracker, startWatcher, notify } = require('./canh-bao');
const caiDat = require('./cai-dat');
const agy = require('./agy');
let sea = null; try { sea = require('node:sea'); } catch {}
const IS_SEA = !!(sea && sea.isSea());   // bản 1 file (Node SEA): giao diện nằm trong file chạy

const VERSION = '0.2.1';
const args = process.argv.slice(2);
const CMD = args[0] && !args[0].startsWith('-') ? args[0] : '';
const argVal = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const LAN = args.includes('--lan');
const NO_WATCH = args.includes('--khong-canh-bao');
const BG = args.includes('--nen');       // chạy nền (tự bật khi đăng nhập): không tự mở trình duyệt
const PORT = Number(argVal('--port')) || 4321;
const HOST = LAN ? '0.0.0.0' : '127.0.0.1';
const HOME = os.homedir();
const CLAUDE_PROJECTS = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude'), 'projects');
const CONF_DIR = process.platform === 'win32'
  ? path.join(process.env.APPDATA || HOME, 'mat-agent')
  : path.join(process.env.XDG_CONFIG_HOME || path.join(HOME, '.config'), 'mat-agent');
const PUBLIC = path.join(__dirname, 'public');
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CLIP = 4000;            // cắt chuỗi dài để giao diện nhẹ
const TAIL_BYTES = 3 * 1024 * 1024; // khi mở phiên chỉ đọc 3 MB cuối
const ACTIVE_MS = 90 * 1000;  // có ghi trong 90 giây = đang chạy

// ---------- Mã truy cập ----------
function loadToken() {
  const f = path.join(CONF_DIR, 'token');
  try { const t = fs.readFileSync(f, 'utf8').trim(); if (t.length >= 16) return t; } catch {}
  const t = crypto.randomBytes(12).toString('base64url');
  fs.mkdirSync(CONF_DIR, { recursive: true });
  fs.writeFileSync(f, t + '\n', { mode: 0o600 });
  return t;
}
const TOKEN = loadToken();
const tracker = new Tracker(CONF_DIR);
function authed(req, url) {
  const got = Buffer.from(String(url.searchParams.get('t') || req.headers['x-token'] || ''));
  const want = Buffer.from(TOKEN);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

// ---------- Tiện ích ----------
const clip = (s, n = CLIP) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n) + `… (+${s.length - n} ký tự)` : s; };
const rel = (p) => { p = String(p ?? ''); return p.startsWith(HOME) ? '~' + p.slice(HOME.length) : p; };
function flatten(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => (c.type === 'text' ? c.text : c.type === 'image' ? '[ảnh]' : '')).join('\n');
  return '';
}

// ---------- Danh sách phiên ----------
const metaCache = new Map(); // id -> { size, cwd, title }
async function readHead(file, bytes) {
  const fh = await fsp.open(file, 'r');
  try { const buf = Buffer.alloc(bytes); const { bytesRead } = await fh.read(buf, 0, bytes, 0); return buf.subarray(0, bytesRead).toString('utf8'); }
  finally { await fh.close(); }
}
async function sessionMeta(id, file, size) {
  const c = metaCache.get(id);
  if (c && (c.title || c.size === size)) return c;
  let cwd = '', title = '';
  try {
    const head = await readHead(file, 256 * 1024);
    for (const line of head.split('\n')) {
      let o; try { o = JSON.parse(line); } catch { continue; }
      if (!cwd && o.cwd) cwd = o.cwd;
      if (!title && o.type === 'user' && !o.isMeta && !o.isSidechain) {
        const t = flatten(o.message?.content).trim();
        if (t && !t.startsWith('<')) title = t.replace(/\s+/g, ' ').slice(0, 90);
      }
      if (cwd && title) break;
    }
  } catch {}
  const m = { size, cwd, title };
  metaCache.set(id, m);
  return m;
}
async function listSessions() {
  const found = [];
  let dirs = [];
  try { dirs = await fsp.readdir(CLAUDE_PROJECTS, { withFileTypes: true }); } catch { return []; }
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    const dir = path.join(CLAUDE_PROJECTS, d.name);
    let files = [];
    try { files = await fsp.readdir(dir); } catch { continue; }
    for (const f of files) {
      if (!f.endsWith('.jsonl') || !ID_RE.test(f.slice(0, -6))) continue;
      const file = path.join(dir, f);
      try { const st = await fsp.stat(file); if (st.size > 0) found.push({ id: f.slice(0, -6), file, mtime: st.mtimeMs, size: st.size }); } catch {}
    }
  }
  for (const s of await agy.listAgySessions().catch(() => [])) found.push(s);
  found.sort((a, b) => b.mtime - a.mtime);
  const top = found.slice(0, 40);
  const now = Date.now();
  const proj = (cwd) => (!cwd ? '?' : cwd === HOME ? '~' : path.basename(cwd));
  return Promise.all(top.map(async (s) => {
    const active = now - s.mtime < ACTIVE_MS;
    if (s.agent) return { id: s.id, file: s.file, agent: s.agent, cwd: rel(s.cwdAbs), project: proj(s.cwdAbs), title: s.title, mtime: s.mtime, active };
    const m = await sessionMeta(s.id, s.file, s.size);
    return { id: s.id, file: s.file, agent: 'claude', cwd: rel(m.cwd), project: proj(m.cwd), title: m.title, mtime: s.mtime, active };
  }));
}

// ---------- Chuẩn hoá nhật ký Claude thành sự kiện ----------
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'Write', 'NotebookEdit']);
function toolEvent(item) {
  const i = item.input || {};
  const ev = { kind: EDIT_TOOLS.has(item.name) ? 'edit' : 'tool', id: item.id, name: item.name, main: '', sub: '', detail: '' };
  switch (item.name) {
    case 'Bash': ev.main = clip(i.command, 600); ev.sub = i.description || ''; if ((i.command || '').length > 600) ev.detail = clip(i.command); break;
    case 'Read': ev.main = rel(i.file_path) + (i.offset ? `  (từ dòng ${i.offset})` : ''); break;
    case 'Edit': ev.main = rel(i.file_path); ev.diff = { old: clip(i.old_string, 2000), new: clip(i.new_string, 2000) }; break;
    case 'MultiEdit': ev.main = rel(i.file_path) + `  (${(i.edits || []).length} chỗ)`; ev.diff = { old: clip((i.edits || []).map((e) => e.old_string).join('\n⋯\n'), 2000), new: clip((i.edits || []).map((e) => e.new_string).join('\n⋯\n'), 2000) }; break;
    case 'Write': ev.main = rel(i.file_path) + `  (${String(i.content || '').split('\n').length} dòng, file mới/ghi đè)`; ev.detail = clip(i.content, 2000); break;
    case 'Grep': ev.main = `"${i.pattern}"` + (i.path ? `  trong ${rel(i.path)}` : '') + (i.glob ? `  [${i.glob}]` : ''); break;
    case 'Glob': ev.main = i.pattern + (i.path ? `  trong ${rel(i.path)}` : ''); break;
    case 'WebFetch': ev.main = i.url; ev.sub = clip(i.prompt, 200); break;
    case 'WebSearch': ev.main = i.query; break;
    case 'Agent': case 'Task': ev.main = (i.description || '') + (i.subagent_type ? `  [${i.subagent_type}]` : ''); ev.detail = clip(i.prompt); break;
    case 'TodoWrite': ev.main = `${(i.todos || []).length} việc`; ev.detail = (i.todos || []).map((t) => `${t.status === 'completed' ? '[x]' : t.status === 'in_progress' ? '[~]' : '[ ]'} ${t.content}`).join('\n'); break;
    case 'Skill': ev.main = i.skill + (i.args ? ` ${i.args}` : ''); break;
    default: ev.main = clip(JSON.stringify(i), 300); if (JSON.stringify(i).length > 300) ev.detail = clip(JSON.stringify(i, null, 2));
  }
  return ev;
}
function userText(t) {
  t = String(t).trim();
  if (!t) return null;
  const cmd = t.match(/<command-name>([^<]*)<\/command-name>/);
  if (cmd) { const a = t.match(/<command-args>([^<]*)<\/command-args>/); return { kind: 'user', text: cmd[1] + (a && a[1] ? ' ' + a[1] : '') }; }
  const sum = t.match(/<summary>([^<]*)<\/summary>/);
  if (t.startsWith('<task-notification')) return { kind: 'sys', text: 'Thông báo: ' + (sum ? sum[1] : 'tác vụ nền') };
  if (t.startsWith('<')) return { kind: 'sys', text: clip(t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), 300) };
  return { kind: 'user', text: clip(t) };
}
function normalize(o) {
  if (!o || o.isMeta || o.isSidechain) return [];
  const ts = o.timestamp;
  const out = [];
  const content = o.message?.content;
  if (o.type === 'user') {
    if (typeof content === 'string') { const e = userText(content); if (e) out.push(e); }
    else if (Array.isArray(content)) {
      for (const c of content) {
        if (c.type === 'tool_result') out.push({ kind: 'result', id: c.tool_use_id, text: clip(flatten(c.content), 3000), error: !!c.is_error });
        else if (c.type === 'text') { const e = userText(c.text); if (e) out.push(e); }
        else if (c.type === 'image') out.push({ kind: 'user', text: '[ảnh]' });
      }
    }
  } else if (o.type === 'assistant' && Array.isArray(content)) {
    for (const c of content) {
      if (c.type === 'thinking' && c.thinking) out.push({ kind: 'think', text: clip(c.thinking) });
      else if (c.type === 'thinking' || c.type === 'redacted_thinking') out.push({ kind: 'think', hidden: true });
      else if (c.type === 'text' && c.text?.trim()) out.push({ kind: 'text', text: clip(c.text, 8000) });
      else if (c.type === 'tool_use') out.push(toolEvent(c));
    }
  }
  for (const e of out) e.ts = ts;
  return out;
}

// ---------- Phát trực tiếp (SSE) ----------
function sseStart(res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  return (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
}
// agy/Antigravity: file SQLite, đọc theo số bước thay vì theo byte.
async function streamAgy(req, res, session) {
  const send = sseStart(res);
  let after = -1, busy = false, closed = false, lastVer = -1, lastM = -1;
  async function pump(first) {
    if (busy || closed) return; busy = true;
    try {
      const m = await agy.mtimeOf(session.file);
      if (m !== lastM) {
        lastM = m;
        const stale = Date.now() - m > ACTIVE_MS;
        const { steps, next } = agy.readSteps(session.file, after, { stale, limit: first ? 3000 : 0 });
        after = next;
        const events = [];
        for (const st of steps) events.push(...agy.toEvents(st, { toolEvent, clip }));
        if (events.length) send({ events });
        if (!stale && steps.length === 0 && !first) lastM = -1; // bước đang chạy dở: lần sau đọc lại
      }
      if (first) send({ ready: true });
      await tracker.update(session.id, session.file);
      const h = tracker.view(session.id);
      if (h && h.ver !== lastVer) { lastVer = h.ver; send({ health: h }); }
    } catch (e) { send({ error: 'Không đọc được phiên agy: ' + e.message }); }
    busy = false;
  }
  await pump(true);
  const tick = setInterval(() => pump(false), 700);
  const ping = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => { closed = true; clearInterval(tick); clearInterval(ping); });
}
async function stream(req, res, session) {
  if (session.agent !== 'claude') return streamAgy(req, res, session);
  const send = sseStart(res);
  let pos = 0, carry = '', busy = false, closed = false, lastVer = -1;
  try { const st = await fsp.stat(session.file); pos = Math.max(0, st.size - TAIL_BYTES); } catch {}
  const skipFirst = pos > 0;
  async function pump(first) {
    if (busy || closed) return; busy = true;
    try {
      const st = await fsp.stat(session.file);
      if (st.size < pos) { pos = 0; carry = ''; send({ reset: true }); }
      if (st.size > pos) {
        const fh = await fsp.open(session.file, 'r');
        const len = st.size - pos, buf = Buffer.alloc(len);
        await fh.read(buf, 0, len, pos); await fh.close();
        pos = st.size;
        const lines = (carry + buf.toString('utf8')).split('\n');
        carry = lines.pop();
        if (first && skipFirst) lines.shift(); // dòng đầu bị cắt dở
        const events = [];
        for (const l of lines) { if (!l.trim()) continue; try { events.push(...normalize(JSON.parse(l))); } catch {} }
        if (events.length) send({ events });
      }
      if (first) send({ ready: true });
      await tracker.update(session.id, session.file);
      const h = tracker.view(session.id);
      if (h && h.ver !== lastVer) { lastVer = h.ver; send({ health: h }); }
    } catch (e) { send({ error: 'Không đọc được nhật ký: ' + e.message }); }
    busy = false;
  }
  await pump(true);
  const tick = setInterval(() => pump(false), 400);
  const ping = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => { closed = true; clearInterval(tick); clearInterval(ping); });
}

// ---------- Máy chủ ----------
const STATIC = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/style.css': 'style.css', '/sw.js': 'sw.js', '/manifest.webmanifest': 'manifest.webmanifest', '/icon.svg': 'icon.svg', '/icon-192.png': 'icon-192.png', '/icon-512.png': 'icon-512.png' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
function readStatic(name, cb) {
  if (!IS_SEA) return fs.readFile(path.join(PUBLIC, name), cb);
  try { cb(null, Buffer.from(sea.getAsset(name))); } catch (e) { cb(e); }
}
// Biểu tượng cho thông báo: bản 1 file thì chép ra thư mục cấu hình.
function iconPath() {
  if (!IS_SEA) return path.join(PUBLIC, 'icon-192.png');
  const f = path.join(CONF_DIR, 'icon.png');
  try { if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(sea.getAsset('icon-192.png'))); return f; } catch { return undefined; }
}
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (STATIC[url.pathname]) {
    const name = STATIC[url.pathname];
    readStatic(name, (err, data) => {
      if (err) return json(res, 404, { error: 'không có' });
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
    return;
  }
  if (!url.pathname.startsWith('/api/')) return json(res, 404, { error: 'không có' });
  if (!authed(req, url)) return json(res, 401, { error: 'Sai mã truy cập' });
  if (url.pathname === '/api/info') return json(res, 200, { version: VERSION, lan: LAN, host: os.hostname() });
  if (url.pathname === '/api/sessions') return json(res, 200, (await listSessions()).map(({ file, ...s }) => ({ ...s, warn: tracker.count(s.id) })));
  if (url.pathname === '/api/stream') {
    const id = url.searchParams.get('id') || '';
    if (!ID_RE.test(id)) return json(res, 400, { error: 'id không hợp lệ' });
    const s = (await listSessions()).find((x) => x.id === id);
    if (!s) return json(res, 404, { error: 'Không thấy phiên' });
    return stream(req, res, s);
  }
  json(res, 404, { error: 'không có' });
});

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  return out;
}
const HELP = `
  Mắt Agent ${VERSION} — xem agent (Claude Code, agy) nghĩ gì, làm gì; cảnh báo dùng AI sai cách

  mat-agent                 chạy trạm, mở http://localhost:${PORT}
  mat-agent mo              mở cửa sổ Mắt Agent (chưa chạy thì chạy luôn)
  mat-agent --lan           cho điện thoại cùng WiFi xem (in mã QR)
  mat-agent cai-dat         cài chạy nền, tự bật khi đăng nhập (install)
  mat-agent go-cai-dat      gỡ chạy nền (uninstall)
  mat-agent --thu-thong-bao gửi 1 thông báo thử
  Tuỳ chọn: --port 4322, --khong-canh-bao
  Ngưỡng cảnh báo: ${rel(path.join(CONF_DIR, 'canh-bao.json'))}
`;
const CTX = { isSea: IS_SEA, scriptPath: __filename, confDir: CONF_DIR, port: PORT, token: TOKEN, get icon() { return IS_SEA ? iconPath() : path.join(PUBLIC, 'icon-512.png'); } };
if (args.includes('--help') || args.includes('-h') || CMD === 'help') {
  console.log(HELP);
} else if (CMD === 'cai-dat' || CMD === 'install') {
  process.exitCode = caiDat.install(CTX);
} else if (CMD === 'go-cai-dat' || CMD === 'uninstall') {
  process.exitCode = caiDat.uninstall(CTX);
} else if (CMD === 'mo' || CMD === 'open') {
  startServer(true);   // đang chạy nền thì mở cửa sổ; chưa chạy thì chạy rồi mở
} else if (CMD) {
  console.log(`  Không hiểu lệnh "${CMD}".` + HELP); process.exitCode = 1;
} else if (args.includes('--thu-thong-bao')) {
  notify({ title: '⚠ Mắt Agent · thông báo thử', body: '• Context 260k token. Đây chỉ là thử.\n• Bấm "Xem phiên" để mở Mắt Agent.', critical: false,
    icon: iconPath(), openUrl: `http://localhost:${PORT}/?t=${TOKEN}` });
} else if (process.platform === 'win32' && IS_SEA && !BG && args.length === 0 && process.stdin.isTTY && !samePathWin(process.execPath, caiDat.installedExe())) {
  // Bấm đúp file .exe vừa tải về: hỏi có cài chạy nền không.
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
  rl.question('\n  Mắt Agent: cài chạy nền và tự bật khi mở máy? [C/k] ', (a) => {
    rl.close();
    if (!/^k/i.test(a.trim())) { process.exitCode = caiDat.install(CTX); setTimeout(() => {}, 4000); }
    else startServer();
  });
} else startServer();

// Mở giao diện: Omarchy thì mở như app (cửa sổ riêng), còn lại mở trình duyệt mặc định.
function openApp(url) {
  const o = { detached: true, stdio: 'ignore', windowsHide: true };
  if (process.platform === 'win32') return spawn('cmd', ['/c', 'start', '', url], o).unref();
  const webapp = spawnSync('sh', ['-c', 'command -v omarchy-launch-webapp'], { encoding: 'utf8' }).stdout.trim();
  spawn(webapp || 'xdg-open', [url], o).unref();
}
function samePathWin(a, b) { return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase(); }
function startServer(openAfter) {
  server.on('error', (e) => {
    if (e.code !== 'EADDRINUSE') { console.error(e.message); process.exit(1); }
    // Mắt Agent đã chạy (thường là chạy nền): mở luôn giao diện thay vì báo lỗi.
    if (!LAN) return http.get({ host: '127.0.0.1', port: PORT, path: '/api/info', headers: { 'x-token': TOKEN }, timeout: 1500 }, (r) => {
      r.resume();
      if (r.statusCode !== 200) return busy();
      openApp(`http://localhost:${PORT}/?t=${TOKEN}`);
      console.log(`  Mắt Agent đang chạy, đã mở cửa sổ. (Link: http://localhost:${PORT})`);
    }).on('error', busy);
    busy();
  });
  function busy() {
    console.error(`\n  Cổng ${PORT} đang bận. Có thể Mắt Agent đang chạy nền rồi, mở thử:\n  http://localhost:${PORT}/?t=${TOKEN}\n`);
    console.error(`  Muốn chạy kiểu khác (vd --lan): ${process.platform === 'win32' ? 'mat-agent go-cai-dat' : 'systemctl --user stop mat-agent'}, hoặc thêm --port 4322\n`);
    process.exit(1);
  }
  server.listen(PORT, HOST, () => {
    console.log(`\n  Mắt Agent ${VERSION}  ·  đọc nhật ký: ${rel(CLAUDE_PROJECTS)}${agy.available ? " + agy (~/.gemini/antigravity-cli)" : ""}\n`);
    console.log(`  Trên máy này:  http://localhost:${PORT}/?t=${TOKEN}`);
    try { fs.writeFileSync(path.join(CONF_DIR, 'pid'), String(process.pid)); } catch {}
    if (openAfter) openApp(`http://localhost:${PORT}/?t=${TOKEN}`);
    if (process.platform === 'win32' && !BG) spawn('cmd', ['/c', 'start', '', `http://localhost:${PORT}/?t=${TOKEN}`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    if (!NO_WATCH) {
      startWatcher({ tracker, listSessions, icon: iconPath(), urlFor: (id) => `http://localhost:${PORT}/?t=${TOKEN}#s=${id}` });
      console.log(`  Cảnh báo dùng AI sai cách: bật (ngưỡng ở ${rel(tracker.cfgFile)}; tắt: --khong-canh-bao)`);
    }
    if (!LAN) { console.log(`\n  Muốn xem trên điện thoại (cùng WiFi): chạy lại với --lan\n`); return; }
    const ips = lanAddresses();
    for (const ip of ips) console.log(`  Điện thoại:    http://${ip}:${PORT}/?t=${TOKEN}`);
    if (ips[0]) {
      const q = spawnSync('qrencode', ['-t', 'ansiutf8', '-m', '1', `http://${ips[0]}:${PORT}/?t=${TOKEN}`], { encoding: 'utf8' });
      if (q.status === 0) console.log('\n  Quét mã này bằng điện thoại:\n' + q.stdout);
    }
    console.log('  Ai có mã truy cập trong link đều xem được nhật ký. Đừng gửi link cho người khác.\n');
  });
}
