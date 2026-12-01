// Bài thử khói: chạy đúng file người dùng tải về (hoặc mã nguồn) trên máy sạch, HOME giả.
//   node thu/khoi.js                      → chạy mã nguồn (node server.js)
//   node thu/khoi.js dist/mat-agent.exe   → chạy file build
// Kiểm: --help; trạm + /api/info (có mã 200, thiếu mã 401); Windows thêm cai-dat/go-cai-dat
// (chép file, khoá Run, trạm nền lên ở cổng 4321, gỡ thì tắt hết). Linux/macOS bỏ qua cai-dat
// (Linux đụng systemd user thật; macOS chưa hỗ trợ chạy nền).
// Không để trong npm test vì trên Windows nó ghi khoá Run thật (HKCU) — chỉ chạy trên máy CI.
'use strict';
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('child_process');

const WIN = process.platform === 'win32';
const ROOT = path.join(__dirname, '..');
const exeArg = process.argv[2];
const CMD = exeArg ? [path.resolve(exeArg)] : [process.execPath, path.join(ROOT, 'server.js')];
const IS_BUILD = !!exeArg;
const VERSION = require(path.join(ROOT, 'package.json')).version;
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';

// Thư mục giả có dấu cách + chữ có dấu: tên người dùng Windows kiểu "Nguyễn Văn A".
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'thử Mắt Agent '));
const ENV = { ...process.env, HOME, USERPROFILE: HOME, APPDATA: path.join(HOME, 'AppData', 'Roaming'),
  LOCALAPPDATA: path.join(HOME, 'AppData', 'Local'), XDG_CONFIG_HOME: path.join(HOME, '.config'),
  XDG_DATA_HOME: path.join(HOME, '.local', 'share'), CLAUDE_CONFIG_DIR: path.join(HOME, '.claude'),
  GEMINI_DIR: path.join(HOME, '.gemini') };
const CONF = WIN ? path.join(ENV.APPDATA, 'mat-agent') : path.join(ENV.XDG_CONFIG_HOME, 'mat-agent');
const token = () => fs.readFileSync(path.join(CONF, 'token'), 'utf8').trim();
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

function run(args) {
  const r = spawnSync(CMD[0], [...CMD.slice(1), ...args], { env: ENV, encoding: 'utf8', timeout: 60000, windowsHide: true });
  const out = (r.stdout || '') + (r.stderr || '');
  console.log(`$ mat-agent ${args.join(' ')} → mã ${r.status}\n${out.replace(/^/gm, '  | ')}`);
  return { status: r.status, out };
}
function get(port, p, headers = {}) {
  return new Promise((ok, fail) => {
    const r = http.get({ host: '127.0.0.1', port, path: p, headers, timeout: 2000 }, (res) => {
      let body = ''; res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      res.on('end', () => ok({ status: res.statusCode, body }));
    });
    r.on('timeout', () => r.destroy(new Error('quá giờ')));
    r.on('error', fail);
  });
}
// Chờ trạm trả lời /api/info (đọc mã mỗi lần: trạm tạo mã lúc khởi động).
async function waitInfo(port, ms = 20000) {
  const end = Date.now() + ms; let last;
  while (Date.now() < end) {
    try { const r = await get(port, '/api/info', { 'x-token': token() }); if (r.status === 200) return JSON.parse(r.body); last = `HTTP ${r.status}`; }
    catch (e) { last = e.message; }
    await sleep(300);
  }
  throw new Error(`trạm không lên ở cổng ${port} sau ${ms / 1000}s (${last})`);
}
async function waitDown(port, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { await get(port, '/api/info'); } catch { return; } await sleep(300); }
  throw new Error(`trạm ở cổng ${port} vẫn chạy sau khi gỡ`);
}
const regHas = () => spawnSync('reg', ['query', RUN_KEY, '/v', 'MatAgent'], { encoding: 'utf8', windowsHide: true });

// Trạm nền không lên: chạy lại lệnh trong khoá Run (thấy lỗi PowerShell), rồi chạy trạm trực tiếp (thấy lỗi trạm).
async function diagnose(regOut) {
  console.log('--- chẩn đoán ---\n' + regOut);
  try { console.log('pid: ' + fs.readFileSync(path.join(CONF, 'pid'), 'utf8')); } catch { console.log('chưa có file pid (trạm chưa từng lắng nghe)'); }
  const m = /REG_SZ\s+powershell\.exe .*?-Command (.*)$/m.exec(regOut);
  if (m) {
    const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', m[1].trim()], { env: ENV, encoding: 'utf8', timeout: 30000 });
    console.log(`powershell → mã ${r.status}\n${r.stdout}${r.stderr}`);
    try { await waitInfo(4321, 10000); console.log('chạy lại lệnh khoá Run (không ẩn): trạm LÊN'); } catch (e) { console.log('chạy lại lệnh khoá Run: ' + e.message); }
  }
  // APPDATA riêng: khỏi ghi đè file pid của trạm 4321 (bước gỡ đọc pid đó để tắt).
  const env = { ...ENV, APPDATA: path.join(HOME, 'chan-doan') };
  const p = spawn(CMD[0], [...CMD.slice(1), '--nen', '--port', '4329'], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('exit', (c) => { out += `\n(trạm thoát mã ${c})`; });
  await sleep(5000); p.kill();
  console.log('chạy trạm trực tiếp:\n' + out + '\n--- hết chẩn đoán ---');
}

const steps = [];
const step = (name, fn) => steps.push({ name, fn });

step('--help', () => {
  const r = run(['--help']);
  assert.equal(r.status, 0);
  assert.match(r.out, new RegExp(`Mắt Agent ${VERSION.replace(/\./g, '\\.')}`));
});

step('trạm + /api/info', async () => {
  const port = await freePort();
  const p = spawn(CMD[0], [...CMD.slice(1), '--port', String(port), '--nen'], { env: ENV, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  try {
    const info = await waitInfo(port);
    assert.equal(info.version, VERSION);
    assert.equal((await get(port, '/api/info')).status, 401, 'thiếu mã phải 401');
    // Giao diện (file tĩnh, không cần mã) phải có sẵn trong file chạy.
    const page = await get(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, /<html/i);
    assert.equal((await get(port, '/app.js')).status, 200, 'thiếu app.js');
  } catch (e) { console.log(out); throw e; }
  finally { p.kill(); }
});

if (WIN) {
  const exe = path.join(ENV.LOCALAPPDATA, 'Programs', 'mat-agent', 'mat-agent.exe');
  step('cai-dat (Windows)', async () => {
    if (regHas().status === 0) throw new Error('máy đã có khoá Run MatAgent từ trước — không thử để khỏi ghi đè');
    const r = run(['cai-dat']);
    assert.equal(r.status, 0);
    if (IS_BUILD) assert.ok(fs.existsSync(exe), `chưa chép vào ${exe}`);
    const q = regHas();
    assert.equal(q.status, 0, 'chưa có khoá Run MatAgent');
    assert.match(q.stdout, /--nen/);
    let info;
    try { info = await waitInfo(4321); }   // trạm nền cai-dat bật ngay
    catch (e) { await diagnose(q.stdout); throw e; }
    assert.equal(info.version, VERSION);
  });
  step('khoá Run bật trạm (giả lập đăng nhập Windows)', async () => {
    const pid = Number(fs.readFileSync(path.join(CONF, 'pid'), 'utf8'));
    process.kill(pid);
    await waitDown(4321);
    const value = /REG_SZ\s+(powershell\.exe .*)$/m.exec(regHas().stdout)?.[1]?.trim();
    assert.ok(value, 'không đọc được lệnh trong khoá Run');
    const r = spawnSync('cmd.exe', ['/d', '/c', value], { env: ENV, encoding: 'utf8', timeout: 30000, windowsHide: true });
    assert.equal(r.status, 0, `lệnh khoá Run → mã ${r.status}\n${r.stdout}${r.stderr}`);
    const info = await waitInfo(4321);
    assert.equal(info.version, VERSION);
  });
  step('go-cai-dat (Windows)', async () => {
    const r = run(['go-cai-dat']);
    assert.equal(r.status, 0);
    assert.notEqual(regHas().status, 0, 'khoá Run vẫn còn');
    await waitDown(4321);
    if (IS_BUILD) assert.ok(!fs.existsSync(exe), `chưa xoá ${exe}`);
  });
}

(async () => {
  console.log(`Thử khói ${IS_BUILD ? CMD[0] : 'mã nguồn'} · ${process.platform} · HOME=${HOME}\n`);
  let bad = 0;
  for (const s of steps) {
    try { await s.fn(); console.log(`✔ ${s.name}\n`); }
    catch (e) { bad++; console.log(`✖ ${s.name}: ${e.message}\n`); }
  }
  if (WIN) spawnSync('reg', ['delete', RUN_KEY, '/v', 'MatAgent', '/f'], { windowsHide: true });   // dọn nếu bước gỡ hỏng
  try { fs.rmSync(HOME, { recursive: true, force: true }); } catch {}
  console.log(bad ? `${bad}/${steps.length} bước hỏng` : `${steps.length}/${steps.length} bước đạt`);
  process.exit(bad ? 1 : 0);
})();
