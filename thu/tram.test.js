// Bài thử trạm HTTP (server.js): chạy trạm thật ở cổng tạm với HOME giả, gọi bằng http.
'use strict';
process.env.MAT_AGENT_LANG = 'vi';   // các bài thử kiểm chuỗi tiếng Việt, không phụ thuộc LANG của máy (chạy cả trạm con)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'mat-agent-thu-tram-'));
const ENV = { ...process.env, HOME, USERPROFILE: HOME, APPDATA: path.join(HOME, 'AppData'), XDG_CONFIG_HOME: path.join(HOME, '.config'),
  CLAUDE_CONFIG_DIR: path.join(HOME, '.claude'), GEMINI_DIR: path.join(HOME, '.gemini') };
const CONF = process.platform === 'win32' ? path.join(ENV.APPDATA, 'mat-agent') : path.join(ENV.XDG_CONFIG_HOME, 'mat-agent');
const TOKEN_FILE = path.join(CONF, 'token');
const PROJ = path.join(ENV.CLAUDE_CONFIG_DIR, 'projects', '-tmp-du-an');
const ID = '11111111-2222-4333-8444-555555555555';
const ID_HONG = '11111111-2222-4333-8444-666666666666';
let PORT, tram;

const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const token = () => fs.readFileSync(TOKEN_FILE, 'utf8').trim();
function get(p, { host, headers = {} } = {}) {
  return new Promise((ok, fail) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: p, headers: { host: host || `127.0.0.1:${PORT}`, ...headers } }, (res) => {
      let body = ''; res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body }));
    });
    r.on('error', fail);
  });
}
// Đọc luồng SSE tới khi có {ready}, trả về các gói đã nhận.
function sse(id) {
  return new Promise((ok, fail) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: `/api/stream?id=${id}&t=${token()}` }, (res) => {
      let buf = ''; const got = [];
      res.setEncoding('utf8');
      res.on('data', (d) => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          if (chunk.startsWith('data: ')) got.push(JSON.parse(chunk.slice(6)));
          if (got.some((g) => g.ready)) { r.destroy(); return ok(got); }
        }
      });
    });
    r.on('error', (e) => (e.code === 'ECONNRESET' ? null : fail(e)));
    setTimeout(() => { r.destroy(); fail(new Error('SSE quá giờ')); }, 5000);
  });
}

test.before(async () => {
  fs.mkdirSync(PROJ, { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'mau', 'claude-phien.jsonl'), path.join(PROJ, ID + '.jsonl'));
  // nhật ký "định dạng mới": JSON được nhưng không còn khuôn cũ
  fs.writeFileSync(path.join(PROJ, ID_HONG + '.jsonl'), Array.from({ length: 30 }, (_, i) =>
    JSON.stringify({ kind: 'turn', version: '9.9.9', role: i % 2 ? 'model' : 'human', parts: ['x'] })).join('\n') + '\n');
  fs.mkdirSync(CONF, { recursive: true });
  fs.writeFileSync(TOKEN_FILE, 'ma-thu-0123456789abcdef\n');
  PORT = await freePort();
  tram = spawn(process.execPath, [path.join(ROOT, 'server.js'), '--port', String(PORT), '--khong-canh-bao'], { env: ENV, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  await new Promise((ok, fail) => {
    tram.stdout.on('data', (d) => { out += d; if (out.includes('Trên máy này')) ok(); });
    tram.stderr.on('data', (d) => { out += d; });
    tram.on('exit', (c) => fail(new Error('trạm thoát ' + c + ': ' + out)));
    setTimeout(() => fail(new Error('trạm không chạy: ' + out)), 5000);
  });
});
// Chờ tiến trình thoát hẳn rồi mới xoá thư mục tạm: Windows còn giữ file thì báo ENOTEMPTY/EBUSY.
const tat = (p) => new Promise((ok) => { if (!p || p.exitCode !== null || p.signalCode) return ok(); p.once('exit', ok); p.kill(); });
test.after(async () => { await tat(tram); fs.rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

test('--help in đúng phiên bản trong package.json', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'server.js'), '--help'], { env: ENV, encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.ok(r.stdout.includes('Mắt Agent ' + require('../package.json').version));
});

test('--help theo --lang / LANG (đúng ngôn ngữ)', () => {
  const chay = (env, ...a) => spawnSync(process.execPath, [path.join(ROOT, 'server.js'), ...a, '--help'], { env: { ...ENV, ...env }, encoding: 'utf8' }).stdout;
  assert.match(chay({ MAT_AGENT_LANG: '', LC_ALL: '', LC_MESSAGES: '', LANG: 'en_US.UTF-8' }), /watch what your agent/);
  assert.match(chay({ MAT_AGENT_LANG: '', LC_ALL: '', LC_MESSAGES: '', LANG: 'vi_VN.UTF-8' }), /xem agent .* nghĩ gì/);
  assert.match(chay({ MAT_AGENT_LANG: '', LC_ALL: '', LC_MESSAGES: '', LANG: 'en_US.UTF-8' }, '--lang', 'vi'), /xem agent .* nghĩ gì/);
});

test('/lang.js báo ngôn ngữ ép (giao diện web theo), /i18n.js được phục vụ', async () => {
  const l = await get('/lang.js');
  assert.equal(l.status, 200);
  assert.equal(l.body.trim(), 'window.MAT_LANG = "vi";');
  const i = await get('/i18n.js');
  assert.equal(i.status, 200);
  assert.ok(i.body.includes('MatI18n'));
});

test('thiếu hoặc sai mã truy cập → 401', async () => {
  assert.equal((await get('/api/info')).status, 401);
  assert.equal((await get('/api/info?t=sai-ma-0123456789abc')).status, 401);
  const ok = await get('/api/info', { headers: { 'x-token': token() } });
  assert.equal(ok.status, 200);
  assert.equal(JSON.parse(ok.body).version, require('../package.json').version);
});

test('file tĩnh: chỉ theo danh sách; ../ và đường lạ → 404', async () => {
  assert.equal((await get('/')).status, 200);
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/server.js', '/public/app.js', '/..%2fpackage.json', '/api/../../etc/passwd']) {
    const r = await get(p);
    assert.ok(r.status === 404 || r.status === 401, `${p} → ${r.status}`);
    assert.ok(!r.body.includes('require('), p);
  }
});

test('id phiên sai → 400, không có → 404', async () => {
  const t = token();
  assert.equal((await get(`/api/stream?id=../../etc&t=${t}`)).status, 400);
  assert.equal((await get(`/api/stream?id=${ID.replace('1111', '9999')}&t=${t}`)).status, 404);
});

test('Host lạ (DNS rebinding) → 403; localhost và 127.0.0.1 được', async () => {
  assert.equal((await get('/', { host: 'evil.example.com' })).status, 403);
  assert.equal((await get('/api/info', { host: `attacker.test:${PORT}`, headers: { 'x-token': token() } })).status, 403);
  assert.equal((await get('/', { host: `localhost:${PORT}` })).status, 200);
  assert.equal((await get('/', { host: `127.0.0.1:${PORT}` })).status, 200);
});

test('có CSP và chặn nhúng khung', async () => {
  const r = await get('/');
  assert.match(r.headers['content-security-policy'], /default-src 'self'/);
  assert.match(r.headers['content-security-policy'], /script-src 'self'(;|$)/);
  assert.equal(r.headers['x-frame-options'], 'DENY');
  assert.ok(!/<script>|\sstyle="|\son\w+="/.test(r.body), 'index.html không có script/style/onclick nội tuyến');
});

test('danh sách phiên + luồng sự kiện; khoá bí mật bị che', async () => {
  const list = JSON.parse((await get(`/api/sessions?t=${token()}`)).body);
  const s = list.find((x) => x.id === ID);
  assert.ok(s, 'có phiên mẫu');
  assert.equal(s.title, 'Sửa lỗi đăng nhập ở trang /login');
  assert.equal(s.project, 'du-an');
  assert.ok(!('file' in s), 'không lộ đường dẫn file nhật ký');
  const got = await sse(ID);
  const all = JSON.stringify(got);
  const ev = got.flatMap((g) => g.events || []);
  assert.ok(ev.some((e) => e.name === 'Bash'));
  assert.ok(!all.includes('sk-test1234567890'), 'khoá không ra giao diện');
  assert.ok(all.includes('•••'));
  assert.ok(!got.some((g) => g.format), 'phiên bình thường: không báo đổi định dạng');
});

test('nhật ký định dạng lạ → báo "có thể đã đổi định dạng" thay vì trống', async () => {
  const got = await sse(ID_HONG);
  const w = got.find((g) => g.format);
  assert.ok(w, 'có gói format');
  assert.match(w.format, /Claude Code \(bản 9\.9\.9\) có thể đã đổi định dạng/);
});

test('mat-agent doi-ma: mã mới có hiệu lực ngay, mã cũ hết', async () => {
  const cu = token();
  const r = spawnSync(process.execPath, [path.join(ROOT, 'server.js'), 'doi-ma', '--port', String(PORT)], { env: ENV, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const moi = token();
  assert.notEqual(moi, cu);
  assert.ok(r.stdout.includes(moi));
  if (process.platform !== 'win32') assert.equal(fs.statSync(TOKEN_FILE).mode & 0o777, 0o600);
  assert.equal((await get('/api/info', { headers: { 'x-token': moi } })).status, 200);
  assert.equal((await get('/api/info', { headers: { 'x-token': cu } })).status, 401);
});

test('--khong-che: hiện nguyên chuỗi (người dùng tự chọn)', async () => {
  const port = await freePort();
  const p = spawn(process.execPath, [path.join(ROOT, 'server.js'), '--port', String(port), '--khong-canh-bao', '--khong-che'], { env: ENV, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    await new Promise((ok) => p.stdout.on('data', (d) => { if (String(d).includes('Trên máy này')) ok(); }));
    const old = PORT; PORT = port;
    try { assert.ok(JSON.stringify(await sse(ID)).includes('sk-test1234567890')); } finally { PORT = old; }
  } finally { await tat(p); }
});
