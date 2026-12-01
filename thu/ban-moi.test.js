// Bài thử kiểm tra bản mới (ban-moi.js): so phiên bản, hỏi tối đa 1 lần/ngày, lỗi mạng thì im lặng.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { kiem, moiHon } = require('../ban-moi');

test('so phiên bản: số lớn hơn, bản chính thức > rc, rc2 > rc1', () => {
  assert.ok(moiHon('0.4.0', '0.4.0-rc1'));
  assert.ok(moiHon('v1.0.0', '0.9.9'));
  assert.ok(moiHon('0.10.0', '0.9.0'));
  assert.ok(moiHon('1.0.0-rc2', '1.0.0-rc1'));
  assert.ok(!moiHon('0.2.1', '0.4.0-rc1'));
  assert.ok(!moiHon('0.4.0', '0.4.0'));
  assert.ok(!moiHon('0.4.0-rc1', '0.4.0'));
  assert.ok(!moiHon('rác', '0.4.0'));
});

test('hỏi GitHub ≤ 1 lần/ngày, lưu kết quả; quá 1 ngày thì hỏi lại; lỗi mạng không báo gì', async (t) => {
  let hoi = 0, tra = { tag_name: 'v0.5.0', html_url: 'https://github.com/thanhpd123/mat-agent/releases/tag/v0.5.0' };
  const sv = http.createServer((req, res) => { hoi++; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(tra)); });
  await new Promise((ok) => sv.listen(0, '127.0.0.1', ok));
  t.after(() => sv.close());
  const url = `http://127.0.0.1:${sv.address().port}/`;
  const confDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mat-agent-thu-ban-moi-'));
  t.after(() => fs.rmSync(confDir, { recursive: true, force: true }));
  const now = Date.now();

  assert.deepEqual(await kiem({ version: '0.4.0-rc1', confDir, url, now }), { ban: '0.5.0', url: tra.html_url });
  assert.equal(hoi, 1);
  assert.deepEqual(await kiem({ version: '0.4.0-rc1', confDir, url, now: now + 3600e3 }), { ban: '0.5.0', url: tra.html_url });
  assert.equal(hoi, 1, 'trong 1 ngày: dùng kết quả đã lưu, không hỏi lại');
  assert.equal(await kiem({ version: '0.5.0', confDir, url, now: now + 3600e3 }), null, 'đang dùng bản đó rồi');

  tra = { tag_name: 'v0.6.0', html_url: 'https://lua-dao.example/tai' };
  assert.deepEqual(await kiem({ version: '0.4.0-rc1', confDir, url, now: now + 25 * 3600e3 }),
    { ban: '0.6.0', url: 'https://github.com/thanhpd123/mat-agent/releases' }, 'link không phải github.com thì dùng trang Releases');
  assert.equal(hoi, 2);

  const confMoi = fs.mkdtempSync(path.join(os.tmpdir(), 'mat-agent-thu-ban-moi-'));
  t.after(() => fs.rmSync(confMoi, { recursive: true, force: true }));
  assert.equal(await kiem({ version: '0.4.0', confDir: confMoi, url: 'http://127.0.0.1:1/' }), null, 'lỗi mạng: không báo gì');
});
