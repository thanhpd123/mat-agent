// Bài thử content script tiện ích trên trang chat giả, chạy bằng Chromium/Chrome ẩn (--dump-dom, không chụp ảnh).
// Không có Chromium thì bỏ qua. Đặt CHROME=/đường/dẫn để chọn trình duyệt.
'use strict';
process.env.MAT_AGENT_LANG = 'vi';   // bài thử kiểm chuỗi tiếng Việt, không phụ thuộc LANG của máy
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFile, spawnSync } = require('child_process');

const DIR = path.join(__dirname, '..');
const CHROME = process.env.CHROME || ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome']
  .find((c) => spawnSync('sh', ['-c', `command -v ${c}`], { stdio: 'ignore' }).status === 0);
const skip = (process.platform === 'win32' || !CHROME) && 'không có Chromium/Chrome';

let srv, port, profile;
test.before(async () => {
  if (skip) return;
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mat-agent-thu-chrome-'));
  // /app/<tên> → chrome/thu/<tên>.html (đường dẫn giống trang hội thoại Gemini), /thu/gia.js, /<file>.js → chrome/
  srv = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const m = p.match(/^\/app\/([a-z-]+)$/);
    const file = m ? path.join(__dirname, m[1] + '.html') : p === '/thu/gia.js' ? path.join(__dirname, 'gia.js') : /^\/_locales\/(vi|en)\/messages\.json$/.test(p) ? path.join(DIR, p) : /^\/[a-z-]+\.js$/.test(p) ? path.join(DIR, p) : null;
    if (!file || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  port = srv.address().port;
});
test.after(() => { if (srv) srv.close(); if (profile) fs.rmSync(profile, { recursive: true, force: true }); });

function moTrang(ten, query = '') {
  return new Promise((ok, fail) => {
    execFile(CHROME, ['--headless', '--disable-gpu', ...(process.env.CI ? ['--no-sandbox'] : []), '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`,
      '--virtual-time-budget=25000', '--dump-dom', `http://127.0.0.1:${port}/app/${ten}${query}`], { timeout: 60000, maxBuffer: 64 << 20 }, (err, out) => {
      if (err) return fail(err);
      const m = out.match(/<pre id="kq">([\s\S]*?)<\/pre>/);
      if (!m) return fail(new Error('trang không ghi kết quả'));
      ok(JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')));
    });
  });
}

test('hội thoại dài có sẵn: không thông báo cũ; thêm tin vượt 30 lượt hỏi thì thông báo', { skip, timeout: 90000 }, async () => {
  const kq = await moTrang('nhieu-tin');
  const bao = kq.gui.filter((g) => g.loai === 'bao');
  assert.deepEqual(bao.map((b) => b.khoa.split(':').pop()), ['tin'], JSON.stringify(bao));
  assert.match(bao[0].tieuDe, /^⚠ Gemini · Thử nhiều tin$/);
  assert.match(kq.nut, /35 hỏi/);
  assert.match(kq.nut, /⚠2/, 'nút trên trang vẫn hiện cả cảnh báo "dài" có sẵn');
  assert.ok(!kq.gui.some((g) => g.loai === 'badge' && g.text), 'không đặt số trên biểu tượng tiện ích');
});

test('trang đổi giao diện (không khớp selector): nút hiện "?"', { skip, timeout: 90000 }, async () => {
  const kq = await moTrang('trong');
  assert.match(kq.nut, /\? không đọc được trang/);
  assert.ok(!kq.gui.some((g) => g.loai === 'bao'));
  assert.ok(kq.gui.some((g) => g.loai === 'badge' && g.text === '?'));
});

test('tiện ích có bản tiếng Anh: nút và thông báo ra chữ Anh', { skip, timeout: 90000 }, async () => {
  const kq = await moTrang('nhieu-tin', '?lang=en');
  assert.match(kq.nut, /35 prompts/);
  const bao = kq.gui.find((g) => g.loai === 'bao');
  assert.match(bao.chu, /^35 prompts in one chat\./);
});

test('gợi ý: menu "/" điền không gửi, Enter thường vẫn gửi, Esc đóng, nhắc khi gõ, chip sau câu trả lời (Tab điền chip), mở chat mới sau /tomtat', { skip, timeout: 90000 }, async () => {
  const { kq } = await moTrang('goi-y');
  const b = kq.buoc;
  assert.deepEqual(b.menuTom.menu, ['/tomtat'], JSON.stringify(b.menuTom));
  assert.match(b.sauEnter.o, /^Tóm tắt cuộc trò chuyện này/, 'Enter trong menu: điền câu lệnh');
  assert.equal(b.menuTatCa.menu.length, 7);
  assert.match(b.sauTab.o, /^Trả lời ngắn gọn/, '↓ rồi Tab: chọn lệnh thứ 2');
  assert.deepEqual(b.chuThuong.menu, []);
  assert.deepEqual(kq.gui, ['xin chào', '/te'], 'chỉ 2 lần trang tự gửi: chữ thường và "/te" sau Esc; Enter/Tab trong menu không gửi');
  assert.deepEqual(b.sauEsc.menu, []);
  assert.match(b.nhacMoHo.nhac || '', /Câu hơi cụt/);
  assert.deepEqual(b.chipCode.chips, ['Viết test', 'Giải thích từng phần'], JSON.stringify(b.chipCode));
  assert.equal(b.chipCode.tab, 'Viết test', 'chip đầu có dấu Tab');
  assert.match(b.sauChip.o, /^Viết test cho đoạn code trên/, 'Tab trong ô trống: điền chip đầu');
  assert.deepEqual(b.chipTomTat.chips, ['Mở chat mới với bản tóm tắt'], JSON.stringify(b.chipTomTat));
  assert.equal(kq.moTab, 'https://gemini.google.com/app');
});

test('gợi ý thông minh: dòng "»" của AI bị ẩn và thành chip (Tab điền câu đầu); dòng trong code không tính; không dính vào bản tóm tắt', { skip, timeout: 90000 }, async () => {
  const { kq } = await moTrang('thong-minh');
  const b = kq.buoc;
  assert.deepEqual(b.chipAi.chips, ['Viết test cho hàm cộng', 'Thêm kiểm tra kiểu số', 'Làm hàm cộng nhiều số một lúc, nhận vào một mảng bất kỳ và…'], JSON.stringify(b.chipAi));
  assert.equal(b.chipAi.anD1, true, 'dòng » bị ẩn');
  assert.equal(b.chipAi.tab, 'Viết test cho hàm cộng');
  assert.equal(b.sauTab.o, 'Viết test cho hàm cộng', 'Tab điền nguyên câu, không gửi');
  assert.deepEqual(b.chipCode.chips, ['Viết test', 'Giải thích từng phần'], 'dòng » trong khối code: chip theo luật');
  assert.equal(b.chipCode.anP2, false, 'không ẩn khối code');
  assert.equal(b.chipCode.anD1, true, 'câu trả lời cũ vẫn ẩn');
  assert.deepEqual(b.chipTomTat.chips, ['Mở chat mới với bản tóm tắt']);
  assert.equal(b.chipTomTat.anB3, true, 'ẩn cả khối trích dẫn chỉ chứa dòng »');
  assert.ok(kq.tomTat && kq.tomTat.includes('Mục tiêu: hàm cộng') && !kq.tomTat.includes('»'), String(kq.tomTat));
  assert.deepEqual(kq.thay, ['Gemini'], 'ghi trang đã thấy dòng » (cho trang Tuỳ chọn)');
});

test('trang tự cuộn liên tục (ChatGPT): tiện ích không ghi DOM khi không có gì đổi (lỗi treo CPU/RAM 2/12)', { skip, timeout: 90000 }, async () => {
  const { kq } = await moTrang('cuon', '?host=chatgpt.com');
  console.log('# số thay đổi DOM:', JSON.stringify(kq.dem), 'chip:', JSON.stringify(kq.chips));
  assert.deepEqual(kq.chips, ['Viết test', 'Giải thích từng phần'], 'chip vẫn hiện sau khi trả lời xong');
  assert.ok(kq.dem.dungYen <= 6, `6 giây trang chỉ cuộn mà tiện ích ghi DOM ${kq.dem.dungYen} lần`);
});
