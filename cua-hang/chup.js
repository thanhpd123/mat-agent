#!/usr/bin/env node
// Chụp ảnh cho Chrome Web Store bằng Chromium ẩn: ảnh 1280×800 (1..6) + ô quảng cáo 440×280 (o) → cua-hang/anh/.
// Nút + bảng + lớp gợi ý trên ảnh là tiện ích THẬT (chrome/do.js + goi-y-ui.js chạy trên trang chat giả cua-hang/chat.html, API chrome.* giả lập).
//   node cua-hang/chup.js              (chụp hết cả vi + en; hoặc chọn: node cua-hang/chup.js 4 5 6 en)
//   Tiếng Việt → cua-hang/anh/, tiếng Anh → cua-hang/anh/en/.
//   CHROME=/đường/dẫn CHROME_ARGS="..." node cua-hang/chup.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFile, spawnSync } = require('child_process');
const { promisify } = require('util');
const run = promisify(execFile);

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'anh');
const CHROME = process.env.CHROME || ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome']
  .find((c) => spawnSync('sh', ['-c', `command -v ${c}`], { stdio: 'ignore' }).status === 0);
if (!CHROME) { console.error('Cần Chromium/Chrome'); process.exit(1); }

const LOAI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };
// Chỉ phục vụ /cua-hang/*, /chrome/* và /_locales/* (gia.js đọc /_locales/<lang>/messages.json).
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.startsWith('/_locales/')) p = '/chrome' + p;
  const file = path.join(ROOT, p);
  if (!/^\/(cua-hang|chrome)\/[\w./-]+$/.test(p) || p.includes('..') || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  let body = fs.readFileSync(file);
  if (p === '/chrome/tuy-chon.html') body = body.toString().replace('<script src="luat.js">', '<script src="thu/gia.js"></script><script src="luat.js">');
  res.writeHead(200, { 'Content-Type': LOAI[path.extname(file)] || 'application/octet-stream' });
  res.end(body);
});

srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mat-agent-chup-'));
  fs.mkdirSync(OUT, { recursive: true });
  const tatCa = [['1', 1280, 800], ['2', 1280, 800], ['3', 1280, 800], ['4', 1280, 800], ['5', 1280, 800], ['6', 1280, 800], ['o', 440, 280]];
  const chon = process.argv.slice(2).filter((a) => a !== 'vi' && a !== 'en');
  const chonNN = process.argv.slice(2).filter((a) => a === 'vi' || a === 'en');
  const ds = chon.length ? tatCa.filter(([so]) => chon.includes(so)) : tatCa;
  const dsNN = chonNN.length ? chonNN : ['vi', 'en'];
  const extra = (process.env.CHROME_ARGS || '').split(/\s+/).filter(Boolean);
  const env = { ...process.env, XDG_CONFIG_HOME: path.join(profile, 'cfg'), XDG_CACHE_HOME: path.join(profile, 'cache') };
  try {
    for (const nn of dsNN) for (const [so, w, h] of ds) {
      const thuMuc = nn === 'en' ? path.join(OUT, 'en') : OUT;
      fs.mkdirSync(thuMuc, { recursive: true });
      const ten = path.join(thuMuc, so === 'o' ? 'o-quang-cao-440x280.png' : `anh-${so}-1280x800.png`);
      // Bất đồng bộ: chạy đồng bộ sẽ chặn luôn máy chủ http ở trên (cùng tiến trình).
      await run(CHROME, ['--headless', ...extra, '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${path.join(profile, 'u')}`, '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--virtual-time-budget=12000',
        `--screenshot=${ten}`, `http://127.0.0.1:${port}/cua-hang/khung.html?so=${so}&lang=${nn}`], { timeout: 60000, env });
      console.log('  ' + path.relative(ROOT, ten));
    }
  } finally {
    srv.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
});
