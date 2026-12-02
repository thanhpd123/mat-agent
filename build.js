#!/usr/bin/env node
// Đóng gói Mắt Agent thành 1 file chạy (Node SEA) cho Linux x64 và Windows x64. Chạy trên Linux: node build.js
// Cần Node >= 25.5 (có --build-sea), lệnh tar, xz, zip. Node chính thức tải về ~/.cache/mat-agent-build và so SHA256.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = __dirname;
const VER = process.version;                       // blob SEA phải cùng bản với node đích
const APP_VER = require('./package.json').version;
const CACHE = path.join(os.homedir(), '.cache', 'mat-agent-build', 'node-' + VER);
const DIST = path.join(ROOT, 'dist');
const BUILD = path.join(DIST, '.build');
const TARGETS = [
  { id: 'linux-x64', archive: `node-${VER}-linux-x64.tar.xz`, inner: `node-${VER}-linux-x64/bin/node`, exe: 'mat-agent', out: `mat-agent-${APP_VER}-linux-x64.tar.gz` },
  { id: 'win-x64', archive: `node-${VER}-win-x64.zip`, inner: `node-${VER}-win-x64/node.exe`, exe: 'mat-agent.exe', out: `mat-agent-${APP_VER}-windows-x64.zip` },
];
const MODULES = ['./i18n', './nhat-ky', './canh-bao', './cai-dat', './agy', './ban-moi'];
const ASSETS = ['index.html', 'app.js', 'style.css', 'sw.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'i18n.js'];

const sh = (cmd, args, opts = {}) => { const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts }); if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} lỗi`); };
async function download(url, file) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

async function nodeBinary(t) {
  const bin = path.join(CACHE, `node-${t.id}${t.id.startsWith('win') ? '.exe' : ''}`);
  if (fs.existsSync(bin)) return bin;
  fs.mkdirSync(CACHE, { recursive: true });
  const sums = path.join(CACHE, 'SHASUMS256.txt');
  if (!fs.existsSync(sums)) await download(`https://nodejs.org/dist/${VER}/SHASUMS256.txt`, sums);
  const want = fs.readFileSync(sums, 'utf8').split('\n').find((l) => l.endsWith('  ' + t.archive))?.split(' ')[0];
  if (!want) throw new Error('Không thấy checksum cho ' + t.archive);
  const arc = path.join(CACHE, t.archive);
  if (!fs.existsSync(arc)) { console.log('  tải ' + t.archive); await download(`https://nodejs.org/dist/${VER}/${t.archive}`, arc); }
  if (sha256(arc) !== want) { fs.unlinkSync(arc); throw new Error('Sai checksum ' + t.archive + ' (đã xoá)'); }
  const tmp = fs.mkdtempSync(path.join(CACHE, 'x-'));
  if (arc.endsWith('.zip')) sh('unzip', ['-q', arc, t.inner, '-d', tmp]); else sh('tar', ['-xJf', arc, '-C', tmp, t.inner]);
  fs.renameSync(path.join(tmp, t.inner), bin);
  fs.rmSync(tmp, { recursive: true, force: true });
  return bin;
}

// Gộp server.js + các module thành 1 script (SEA chỉ require được module có sẵn của Node).
function bundle() {
  const strip = (src) => src.replace(/^#!.*\n/, '');
  let out = "'use strict';\nconst __src = {};\nconst __cache = {};\n" +
    "function __req(n) { if (!__src[n]) return require(n); if (!__cache[n]) { const m = { exports: {} }; __cache[n] = m; __src[n](m, m.exports, __req); } return __cache[n].exports; }\n";
  for (const m of MODULES) {
    const src = strip(fs.readFileSync(path.join(ROOT, m + '.js'), 'utf8'));
    out += `__src[${JSON.stringify(m)}] = function (module, exports, require) {\n${src}\n};\n`;
  }
  const main = strip(fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8')).replace(/require\('(\.\/[^']+)'\)/g, (_, n) => {
    if (!MODULES.includes(n)) throw new Error('Thiếu module trong MODULES: ' + n);
    return `__req('${n}')`;
  });
  out += main;
  const f = path.join(BUILD, 'mat-agent.js');
  fs.writeFileSync(f, out);
  sh(process.execPath, ['--check', f]);
  return f;
}

(async () => {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(BUILD, { recursive: true });
  const main = bundle();
  for (const t of TARGETS) {
    const node = await nodeBinary(t);
    const dir = path.join(BUILD, t.id, 'mat-agent');
    fs.mkdirSync(dir, { recursive: true });
    const exe = path.join(dir, t.exe);
    const cfg = path.join(BUILD, `sea-${t.id}.json`);
    fs.writeFileSync(cfg, JSON.stringify({
      main, output: exe, executable: node, disableExperimentalSEAWarning: true,
      assets: Object.fromEntries(ASSETS.map((a) => [a, path.join(ROOT, 'public', a)])),
    }));
    sh(process.execPath, ['--build-sea', cfg], { stdio: ['ignore', 'ignore', 'inherit'] });
    fs.chmodSync(exe, 0o755);
    fs.copyFileSync(path.join(ROOT, 'README.md'), path.join(dir, 'README.md'));
    fs.copyFileSync(path.join(ROOT, 'README.en.md'), path.join(dir, 'README.en.md'));
    fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(dir, 'LICENSE'));
    const out = path.join(DIST, t.out);
    if (t.out.endsWith('.zip')) sh('zip', ['-q', '-r', '-9', out, 'mat-agent'], { cwd: path.dirname(dir) });
    else sh('tar', ['-czf', out, '-C', path.dirname(dir), 'mat-agent']);
    console.log(`  ✓ ${path.relative(ROOT, out)}  (${(fs.statSync(out).size / 1e6).toFixed(0)} MB)`);
  }
  // Tiện ích Chrome (cài tay: giải nén → chrome://extensions → Load unpacked). Bỏ thư mục bài thử.
  const ext = path.join(DIST, `mat-agent-${APP_VER}-chrome.zip`);
  sh('zip', ['-q', '-r', '-9', ext, '.', '-x', 'thu/*'], { cwd: path.join(ROOT, 'chrome') });
  console.log(`  ✓ ${path.relative(ROOT, ext)}`);
  const sums = fs.readdirSync(DIST).filter((f) => !f.startsWith('.')).map((f) => `${sha256(path.join(DIST, f))}  ${f}`).join('\n') + '\n';
  fs.writeFileSync(path.join(DIST, 'SHA256SUMS.txt'), sums);
  process.stdout.write(sums);
})().catch((e) => { console.error('  ✗ ' + e.message); process.exit(1); });
