// Bài thử song ngữ: bảng chuỗi đủ khoá ở cả 2 ngôn ngữ (Node, web, tiện ích Chrome), chọn ngôn ngữ theo LANG, mọi khoá dùng trong mã đều có.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const i18n = require('../i18n');
const web = require('../public/i18n.js');

// Đối số giả: mọi thuộc tính và chuỗi hoá đều ra 'X', để gọi thử các hàm chuỗi mà không biết tham số.
const gia = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 'X' : 'X') });

function kiemBang(ten, bang) {
  const vi = Object.keys(bang.vi).sort(), en = Object.keys(bang.en).sort();
  assert.deepEqual(en, vi, `${ten}: hai bảng lệch khoá`);
  for (const k of vi) {
    const a = bang.vi[k], b = bang.en[k];
    assert.equal(typeof b, typeof a, `${ten}.${k}: vi và en khác kiểu (chuỗi/hàm)`);
    if (typeof a === 'function') {
      assert.equal(b.length, a.length, `${ten}.${k}: số tham số khác nhau`);
      for (const f of [a, b]) {
        const out = f(gia, gia, gia);
        assert.equal(typeof out, 'string', `${ten}.${k}`);
        assert.ok(!/undefined|NaN|\[object/.test(out), `${ten}.${k}: ${out}`);
      }
    } else assert.ok(typeof a === 'string' && a.trim() && b.trim(), `${ten}.${k}: rỗng`);
  }
}

test('bảng chuỗi phía Node: đủ khoá ở cả vi và en', () => kiemBang('node', i18n.TABLES));
test('bảng chuỗi giao diện web: đủ khoá ở cả vi và en', () => kiemBang('web', web.TABLES));

test('mọi khoá gọi trong mã đều có trong bảng', () => {
  const dung = (file, re) => [...read(file).matchAll(re)].map((m) => m[1]);
  const node = new Set(Object.keys(i18n.TABLES.vi));
  for (const [f, re] of [['server.js', /\bt\('([\w.]+)'/g], ['canh-bao.js', /\bt\('([\w.]+)'/g], ['cai-dat.js', /\bt\('([\w.]+)'/g],
    ['nhat-ky.js', /\btr\('([\w.]+)'/g], ['agy.js', /\btr\('([\w.]+)'/g]]) {
    const ks = dung(f, re);
    assert.ok(ks.length, f);
    for (const k of ks) assert.ok(node.has(k), `${f}: thiếu khoá ${k}`);
  }
  const w = new Set(Object.keys(web.TABLES.vi));
  for (const k of dung('public/app.js', /\bt\('([\w.]+)'/g)) assert.ok(w.has(k), `app.js: thiếu khoá ${k}`);
  for (const m of read('public/index.html').matchAll(/data-i18n(?:-\w+)?="([\w.]+)"/g)) assert.ok(w.has(m[1]), `index.html: thiếu khoá ${m[1]}`);
});

test('chọn ngôn ngữ phía Node: --lang > MAT_AGENT_LANG > LC_ALL > LC_MESSAGES > LANG; C/POSIX bỏ qua; không biết → tiếng Việt', () => {
  const d = (env, argv = []) => i18n.detect(env, ['node', 'server.js', ...argv], 'linux');
  assert.deepEqual(d({ LANG: 'vi_VN.UTF-8' }), { lang: 'vi', forced: false });
  assert.deepEqual(d({ LANG: 'en_US.UTF-8' }), { lang: 'en', forced: false });
  assert.equal(d({ LANG: 'de_DE.UTF-8' }).lang, 'en', 'ngôn ngữ khác → tiếng Anh');
  assert.equal(d({ LANG: 'en_US.UTF-8', LC_ALL: 'vi_VN.UTF-8' }).lang, 'vi', 'LC_ALL thắng LANG');
  assert.equal(d({ LANG: 'en_US.UTF-8', LC_MESSAGES: 'vi_VN.UTF-8' }).lang, 'vi', 'LC_MESSAGES thắng LANG');
  assert.equal(d({ LC_ALL: 'C', LANG: 'vi_VN.UTF-8' }).lang, 'vi', 'LC_ALL=C bị bỏ qua');
  assert.equal(d({ LANG: 'C.UTF-8' }).lang, 'vi', 'C.UTF-8 coi như chưa đặt');
  assert.deepEqual(d({}), { lang: 'vi', forced: false }, 'không có biến nào → tiếng Việt như trước');
  assert.deepEqual(d({ LANG: 'vi_VN.UTF-8', MAT_AGENT_LANG: 'en' }), { lang: 'en', forced: true });
  assert.deepEqual(d({ LANG: 'en_US.UTF-8', MAT_AGENT_LANG: 'vi' }), { lang: 'vi', forced: true });
  assert.deepEqual(d({ LANG: 'en_US.UTF-8', MAT_AGENT_LANG: 'vi' }, ['--lang', 'en']), { lang: 'en', forced: true }, 'cờ thắng biến');
  assert.deepEqual(d({ LANG: 'vi_VN.UTF-8' }, ['--lang=en']), { lang: 'en', forced: true });
  assert.equal(d({ LANG: 'en_US.UTF-8', MAT_AGENT_LANG: 'auto' }).lang, 'en', 'auto = theo LANG');
});

test('chọn ngôn ngữ giao diện web: MAT_LANG (trạm ép) > navigator.language', () => {
  assert.equal(web.pick({ navigator: { language: 'vi-VN' } }), 'vi');
  assert.equal(web.pick({ navigator: { language: 'en-US' } }), 'en');
  assert.equal(web.pick({ navigator: { language: 'fr' } }), 'en');
  assert.equal(web.pick({ MAT_LANG: 'vi', navigator: { language: 'en-US' } }), 'vi');
  assert.equal(web.pick({ MAT_LANG: 'en', navigator: { language: 'vi-VN' } }), 'en');
});

test('cùng một cảnh báo ra đúng chữ ở từng ngôn ngữ', () => {
  for (const [lg, re] of [['vi', /Context 260k token/], ['en', /Context is 260k tokens/]]) {
    i18n.setLang(lg);
    assert.match(i18n.t('rule.ctxDo', { ctx: '260k' }), re);
    assert.match(i18n.t('rule.loiLap', { n: 3, key: 'Bash: npm test' }), /3/);
  }
  i18n.setLang('vi');
});

test('tiện ích Chrome: _locales vi/en đủ khoá, cùng placeholder; manifest trỏ đúng khoá, mô tả ≤ 132 ký tự', () => {
  const doc = (lg) => JSON.parse(read('chrome', '_locales', lg, 'messages.json'));
  const vi = doc('vi'), en = doc('en');
  assert.deepEqual(Object.keys(en).sort(), Object.keys(vi).sort());
  for (const k of Object.keys(vi)) {
    assert.ok(vi[k].message.trim() && en[k].message.trim(), k);
    assert.ok(/^\w+$/.test(k), 'tên khoá chỉ chữ/số/_: ' + k);
    assert.deepEqual(Object.keys(en[k].placeholders || {}).sort(), Object.keys(vi[k].placeholders || {}).sort(), 'placeholder lệch: ' + k);
    for (const d of [vi, en]) for (const m of d[k].message.matchAll(/\$(\w+)\$/g)) assert.ok(d[k].placeholders[m[1].toLowerCase()], `${k}: $${m[1]}$ chưa khai báo`);
  }
  const mf = JSON.parse(read('chrome', 'manifest.json'));
  assert.ok(fs.existsSync(path.join(ROOT, 'chrome', '_locales', mf.default_locale)), 'default_locale có thư mục');
  for (const m of read('chrome', 'manifest.json').matchAll(/__MSG_(\w+)__/g)) assert.ok(vi[m[1]], 'manifest dùng khoá ' + m[1]);
  for (const lg of [vi, en]) assert.ok(lg.extDesc.message.length <= 132 && lg.extName.message.length <= 75);
  for (const f of ['luat.js', 'do.js', 'nen.js', 'tuy-chon.js']) for (const m of read('chrome', f).matchAll(/\bM\('(\w+)'/g)) assert.ok(vi[m[1]], `${f}: thiếu khoá ${m[1]}`);
  for (const m of read('chrome', 'tuy-chon.html').matchAll(/data-i18n(?:-html)?="(\w+)"/g)) assert.ok(vi[m[1]], 'tuy-chon.html: thiếu khoá ' + m[1]);
});

test('tiện ích Chrome: luật cảnh báo ra chữ theo MAT_AGENT_LANG (Node tự đọc _locales)', () => {
  const chay = (lang) => spawnSync(process.execPath, ['-e',
    "const L=require('./chrome/luat.js');console.log(L.danhGia({token:150000,hoi:1,dap:1,tep:0,dan:0,site:{ten:'Gemini',kho:'Gem'}},L.MAC_DINH)[0].chu)"],
  { cwd: ROOT, env: { ...process.env, MAT_AGENT_LANG: lang }, encoding: 'utf8' }).stdout;
  assert.match(chay('vi'), /^Hội thoại ~150k token\./);
  assert.match(chay('en'), /^Conversation is ~150k tokens\./);
});
