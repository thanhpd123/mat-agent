#!/usr/bin/env node
// Chụp ảnh cho Chrome Web Store bằng Chromium ẩn: 3 ảnh 1280×800 + ô quảng cáo 440×280 → cua-hang/anh/.
// Nút + bảng trên ảnh là tiện ích THẬT (chrome/do.js chạy trên trang chat giả cua-hang/chat.html, API chrome.* giả lập).
//   node cua-hang/chup.js        (CHROME=/đường/dẫn để chọn trình duyệt)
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

const LOAI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
// Chỉ phục vụ /cua-hang/* và /chrome/*. Trang tuỳ chọn: chèn API chrome.* giả (thu/gia.js) trước script của trang.
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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
  const ds = [['1', 1280, 800], ['2', 1280, 800], ['3', 1280, 800], ['o', 440, 280]];
  try {
    for (const [so, w, h] of ds) {
      const ten = so === 'o' ? 'o-quang-cao-440x280.png' : `anh-${so}-1280x800.png`;
      // Bất đồng bộ: chạy đồng bộ sẽ chặn luôn máy chủ http ở trên (cùng tiến trình).
      await run(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${profile}`, '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--virtual-time-budget=8000',
        `--screenshot=${path.join(OUT, ten)}`, `http://127.0.0.1:${port}/cua-hang/khung.html?so=${so}`], { timeout: 60000 });
      console.log('  ' + path.relative(ROOT, path.join(OUT, ten)));
    }
  } finally {
    srv.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
});
