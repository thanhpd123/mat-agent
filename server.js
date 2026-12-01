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
const banMoi = require('./ban-moi');
const nk = require('./nhat-ky');
const { dbg, clip, rel, flatten, toolEvent, cheEvent, che } = nk;
let sea = null; try { sea = require('node:sea'); } catch {}
const IS_SEA = !!(sea && sea.isSea());   // bản 1 file (Node SEA): giao diện nằm trong file chạy

const VERSION = '0.4.0-rc1';
const args = process.argv.slice(2);
const CMD = args[0] && !args[0].startsWith('-') ? args[0] : '';
const argVal = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const LAN = args.includes('--lan');
const NO_WATCH = args.includes('--khong-canh-bao');
const NO_UPDATE = args.includes('--khong-kiem-ban-moi');
const BG = args.includes('--nen');       // chạy nền (tự bật khi đăng nhập): không tự mở trình duyệt
if (args.includes('--khong-che')) nk.setChe(false);   // mặc định che chuỗi giống khoá bí mật trên giao diện
const PORT = Number(argVal('--port')) || 4321;
const HOST = LAN ? '0.0.0.0' : '127.0.0.1';
const HOME = os.homedir();
const CLAUDE_PROJECTS = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude'), 'projects');
const CONF_DIR = process.platform === 'win32'
  ? path.join(process.env.APPDATA || HOME, 'mat-agent')
  : path.join(process.env.XDG_CONFIG_HOME || path.join(HOME, '.config'), 'mat-agent');
const PUBLIC = path.join(__dirname, 'public');
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TAIL_BYTES = 3 * 1024 * 1024; // khi mở phiên chỉ đọc 3 MB cuối
const ACTIVE_MS = 90 * 1000;  // có ghi trong 90 giây = đang chạy
let BAN_MOI = null;   // { ban, url } khi GitHub có bản mới hơn (ban-moi.js)

// ---------- Mã truy cập ----------
const TOKEN_FILE = path.join(CONF_DIR, 'token');
function newToken() {
  const t = crypto.randomBytes(12).toString('base64url');
  fs.mkdirSync(CONF_DIR, { recursive: true });
  fs.writeFileSync(TOKEN_FILE, t + '\n', { mode: 0o600 });
  try { fs.chmodSync(TOKEN_FILE, 0o600); } catch {}
  return t;
}
function loadToken() {
  try { const t = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); if (t.length >= 16) return t; } catch (e) { if (e.code !== 'ENOENT') dbg('đọc mã truy cập', e); }
  return newToken();
}
let TOKEN = CMD === 'doi-ma' ? '' : loadToken();
let tokenMtime = 0;
try { tokenMtime = fs.statSync(TOKEN_FILE).mtimeMs; } catch {}
// Mã đổi (mat-agent doi-ma) khi trạm đang chạy: đọc lại, link cũ hết hiệu lực ngay.
function currentToken() {
  try { const m = fs.statSync(TOKEN_FILE).mtimeMs; if (m !== tokenMtime) { tokenMtime = m; const t = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); if (t.length >= 16) TOKEN = t; } }
  catch (e) { dbg('kiểm mã truy cập', e); }
  return TOKEN;
}
const tracker = CMD && CMD !== 'mo' && CMD !== 'open' ? null : new Tracker(CONF_DIR);
function authed(req, url) {
  const got = Buffer.from(String(url.searchParams.get('t') || req.headers['x-token'] || ''));
  const want = Buffer.from(currentToken());
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

// ---------- Chống DNS rebinding: chỉ nhận Host là tên/IP của chính máy này ----------
let hostCache = { at: 0, set: new Set() };
function allowedHosts() {
  if (Date.now() - hostCache.at < 10000) return hostCache.set;
  const h = os.hostname().toLowerCase();
  const set = new Set(['localhost', '127.0.0.1', '[::1]', h, h + '.local']);
  if (LAN) for (const ip of lanAddresses()) set.add(ip);
  hostCache = { at: Date.now(), set };
  return set;
}
function hostOk(req) {
  const h = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  return !!h && allowedHosts().has(h);
}
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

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
  } catch (e) { dbg('đọc đầu phiên ' + id, e); }
  const m = { size, cwd, title };
  metaCache.set(id, m);
  return m;
}
async function listSessions() {
  const found = [];
  let dirs = [];
  try { dirs = await fsp.readdir(CLAUDE_PROJECTS, { withFileTypes: true }); } catch (e) { if (e.code !== 'ENOENT') dbg('đọc ' + CLAUDE_PROJECTS, e); dirs = []; }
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
  for (const s of await agy.listAgySessions().catch((e) => { dbg('danh sách phiên agy', e); return []; })) found.push(s);
  found.sort((a, b) => b.mtime - a.mtime);
  const top = found.slice(0, 40);
  const now = Date.now();
  const proj = (cwd) => (!cwd ? '?' : cwd === HOME ? '~' : path.basename(cwd));
  return Promise.all(top.map(async (s) => {
    const active = now - s.mtime < ACTIVE_MS;
    if (s.agent) return { id: s.id, file: s.file, agent: s.agent, cwd: rel(s.cwdAbs), project: proj(s.cwdAbs), title: che(s.title), mtime: s.mtime, active };
    const m = await sessionMeta(s.id, s.file, s.size);
    return { id: s.id, file: s.file, agent: 'claude', cwd: rel(m.cwd), project: proj(m.cwd), title: che(m.title), mtime: s.mtime, active };
  }));
}

// ---------- Phát trực tiếp (SSE) ----------
function sseStart(res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  return (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
}
// agy/Antigravity: file SQLite, đọc theo số bước thay vì theo byte.
async function streamAgy(req, res, session) {
  const send = sseStart(res);
  let after = -1, busy = false, closed = false, lastVer = -1, lastM = -1, lastWarn = '';
  const f = nk.newFormat();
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
        for (const st of steps) {
          if (st.known) { f.lines++; f.msgs++; }
          if (st.bad) { f.bad++; continue; }
          let ev = [];
          try { ev = agy.toEvents(st, { toolEvent, clip }); } catch (e) { f.bad++; dbg('agy bước ' + st.idx, e); }
          f.events += ev.length; events.push(...ev);
        }
        if (events.length) send({ events: events.map(cheEvent) });
        const w = nk.formatWarning(f, session.agent === 'agy' ? 'agy' : 'Antigravity');
        if (w !== lastWarn) { lastWarn = w; send({ format: w }); }
        if (!stale && steps.length === 0 && !first) lastM = -1; // bước đang chạy dở: lần sau đọc lại
      }
      if (first) send({ ready: true });
      await tracker.update(session.id, session.file);
      const h = tracker.view(session.id);
      if (h && h.ver !== lastVer) { lastVer = h.ver; send({ health: h }); }
    } catch (e) { dbg('stream agy', e); send({ error: 'Không đọc được phiên agy: ' + e.message }); }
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
  let pos = 0, carry = '', busy = false, closed = false, lastVer = -1, lastWarn = '';
  let f = nk.newFormat();
  try { const st = await fsp.stat(session.file); pos = Math.max(0, st.size - TAIL_BYTES); } catch (e) { dbg('stat ' + session.file, e); }
  const skipFirst = pos > 0;
  async function pump(first) {
    if (busy || closed) return; busy = true;
    try {
      const st = await fsp.stat(session.file);
      if (st.size < pos) { pos = 0; carry = ''; f = nk.newFormat(); send({ reset: true }); }
      if (st.size > pos) {
        const fh = await fsp.open(session.file, 'r');
        const len = st.size - pos, buf = Buffer.alloc(len);
        await fh.read(buf, 0, len, pos); await fh.close();
        pos = st.size;
        const lines = (carry + buf.toString('utf8')).split('\n');
        carry = lines.pop();
        if (first && skipFirst) lines.shift(); // dòng đầu bị cắt dở
        const events = [];
        for (const l of lines) { if (l.trim()) events.push(...nk.readLine(f, l)); }
        if (events.length) send({ events: events.map(cheEvent) });
        const w = nk.formatWarning(f, 'Claude Code');
        if (w !== lastWarn) { lastWarn = w; send({ format: w }); }
      }
      if (first) send({ ready: true });
      await tracker.update(session.id, session.file);
      const h = tracker.view(session.id);
      if (h && h.ver !== lastVer) { lastVer = h.ver; send({ health: h }); }
    } catch (e) { dbg('stream', e); send({ error: 'Không đọc được nhật ký: ' + e.message }); }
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
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Frame-Options', 'DENY');
  if (!hostOk(req)) return json(res, 403, { error: 'Host không hợp lệ' });
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { return json(res, 400, { error: 'URL sai' }); }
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
  if (url.pathname === '/api/info') return json(res, 200, { version: VERSION, lan: LAN, host: os.hostname(), banMoi: BAN_MOI });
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
  mat-agent doi-ma          tạo mã truy cập mới (link cũ hết hiệu lực ngay)
  mat-agent --thu-thong-bao gửi 1 thông báo thử
  Tuỳ chọn: --port 4322, --khong-canh-bao, --khong-che (hiện cả chuỗi giống khoá bí mật),
            --khong-kiem-ban-moi (không hỏi GitHub có bản mới — kết nối ra ngoài duy nhất, 1 lần/ngày),
            --debug (in lỗi đọc nhật ký ra terminal)
  Ngưỡng cảnh báo: ${rel(path.join(CONF_DIR, 'canh-bao.json'))}
`;
const CTX = { isSea: IS_SEA, scriptPath: __filename, confDir: CONF_DIR, port: PORT, token: TOKEN, get icon() { return IS_SEA ? iconPath() : path.join(PUBLIC, 'icon-512.png'); } };
if (args.includes('--help') || args.includes('-h') || CMD === 'help') {
  console.log(HELP);
} else if (CMD === 'cai-dat' || CMD === 'install') {
  process.exitCode = caiDat.install(CTX);
} else if (CMD === 'go-cai-dat' || CMD === 'uninstall') {
  process.exitCode = caiDat.uninstall(CTX);
} else if (CMD === 'doi-ma') {
  const t = newToken();
  console.log(`\n  Đã tạo mã truy cập mới. Link cũ (máy tính, điện thoại) hết hiệu lực.\n  Mở lại: http://localhost:${PORT}/?t=${t}\n`);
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
    try { fs.writeFileSync(path.join(CONF_DIR, 'pid'), String(process.pid)); } catch (e) { dbg('ghi pid', e); }
    if (openAfter) openApp(`http://localhost:${PORT}/?t=${TOKEN}`);
    if (process.platform === 'win32' && !BG) spawn('cmd', ['/c', 'start', '', `http://localhost:${PORT}/?t=${TOKEN}`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    if (!NO_UPDATE) {
      const chay = () => banMoi.kiem({ version: VERSION, confDir: CONF_DIR }).then((r) => {
        if (r && (!BAN_MOI || BAN_MOI.ban !== r.ban)) console.log(`  Có bản mới ${r.ban}: ${r.url}`);
        BAN_MOI = r;
      }).catch((e) => dbg('kiểm bản mới', e));
      setTimeout(chay, 10000).unref();          // chờ 10 giây: không làm chậm lúc khởi động
      setInterval(chay, 6 * 3600 * 1000).unref();   // kết quả lưu 1 ngày, nên thực tế hỏi GitHub ≤ 1 lần/ngày
    }
    if (!NO_WATCH) {
      startWatcher({ tracker, listSessions, icon: iconPath(), urlFor: (id) => `http://localhost:${PORT}/?t=${currentToken()}#s=${id}` });
      console.log(`  Cảnh báo dùng AI sai cách: bật (ngưỡng ở ${rel(tracker.cfgFile)}; tắt: --khong-canh-bao)`);
    }
    if (!LAN) { console.log(`\n  Muốn xem trên điện thoại (cùng WiFi): chạy lại với --lan\n`); return; }
    const ips = lanAddresses();
    for (const ip of ips) console.log(`  Điện thoại:    http://${ip}:${PORT}/?t=${TOKEN}`);
    if (ips[0]) {
      const q = spawnSync('qrencode', ['-t', 'ansiutf8', '-m', '1', `http://${ips[0]}:${PORT}/?t=${TOKEN}`], { encoding: 'utf8' });
      if (q.status === 0) console.log('\n  Quét mã này bằng điện thoại:\n' + q.stdout);
    }
    console.log('  ⚠ Kết nối là http (không mã hoá): mã truy cập và nhật ký đi qua WiFi dạng chữ thường.');
    console.log('    Chỉ dùng ở WiFi nhà / mạng tin cậy, không dùng WiFi quán, trường, công ty.');
    console.log('  Ai có mã truy cập trong link đều xem được nhật ký. Đừng gửi link cho người khác. Lộ mã: mat-agent doi-ma\n');
  });
}
