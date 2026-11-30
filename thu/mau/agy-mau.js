// Tạo phiên agy giả (SQLite + protobuf) cho bài thử. Khuôn trường theo ghi chú đầu agy.js.
'use strict';
const path = require('path');
const fs = require('fs');
let DatabaseSync = null;
try { ({ DatabaseSync } = require('node:sqlite')); } catch {}

// ---- mã hoá protobuf tối thiểu ----
function vint(n) { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; out.push(b); } while (n); return Buffer.from(out); }
// f(số trường, giá trị): số → varint; chuỗi/Buffer → length-delimited
function f(n, v) {
  if (typeof v === 'number') return Buffer.concat([vint(n * 8), vint(v)]);
  const b = Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8');
  return Buffer.concat([vint(n * 8 + 2), vint(b.length), b]);
}
const m = (...parts) => Buffer.concat(parts);
const time = (ms) => m(f(1, Math.floor(ms / 1000)), f(2, (ms % 1000) * 1e6));

const T0 = Date.UTC(2026, 10, 30, 8, 0, 0);
const buoc = {
  user: (text, ms = T0) => ({ type: 14, payload: m(f(5, m(f(1, time(ms)))), f(19, m(f(2, text)))) }),
  model: ({ text = '', think = '', calls = [], usage = [1000, 60000, 200], ms = T0 + 1000 }) => ({
    type: 15,
    payload: m(
      f(5, m(f(1, time(ms)), f(9, m(f(2, usage[0]), f(5, usage[1]), f(3, usage[2]))))),
      f(20, m(f(1, text), f(3, think), ...calls.map((c) => f(7, m(f(1, c.id), f(2, c.name), f(3, JSON.stringify(c.args)))))))),
  }),
  result: ({ id, name, args = {}, out = '', err = '', ms = T0 + 2000 }) => ({
    type: 132,
    payload: m(
      f(5, m(f(1, time(ms)), f(4, m(f(1, id), f(2, name), f(3, JSON.stringify(args)))))),
      f(140, m(f(2, m(f(1, `Created At: 2026-11-30T08:00:00Z\nCompleted At: 2026-11-30T08:00:01Z\n${out}`))))),
      ...(err ? [f(31, m(f(2, err)))] : [])),
  }),
  nhac: (ten) => ({ type: 101, payload: m(f(114, m(f(3, ten)))) }),
};

// Ghi phiên vào file .db. steps: [{ type, payload, status? }]
function taoPhien(file, steps) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('create table steps (idx integer primary key, step_type integer, status integer, step_payload blob)');
  const ins = db.prepare('insert into steps values (?, ?, ?, ?)');
  steps.forEach((s, i) => ins.run(i, s.type, s.status ?? 3, s.payload));
  db.close();
}
function taoDanhSach(file, rows) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('create table conversation_summaries (conversation_id text, title text, preview text, workspace_uris text, nesting_depth integer, parent_conversation_id text)');
  const ins = db.prepare('insert into conversation_summaries values (?, ?, ?, ?, ?, ?)');
  for (const r of rows) ins.run(r.id, r.title || '', r.preview || '', JSON.stringify(r.ws || []), r.depth || 0, r.parent || null);
  db.close();
}

// Phiên mẫu: hỏi → model gọi run_command → kết quả → model sửa file → lỗi → nhắc hệ thống
const PHIEN_MAU = [
  buoc.user('Chạy bài thử của dự án'),
  buoc.model({ think: 'Chạy npm test trước.', text: 'Mình chạy thử.', calls: [{ id: 'c1', name: 'run_command', args: { CommandLine: 'npm test', toolSummary: 'chạy bài thử' } }] }),
  buoc.result({ id: 'c1', name: 'run_command', args: { CommandLine: 'npm test' }, out: '5 passing' }),
  buoc.model({ calls: [{ id: 'c2', name: 'edit_file', args: { Path: '/tmp/du-an/a.js', Target: 'var', Replacement: 'const' } }], usage: [500, 62000, 100] }),
  { ...buoc.result({ id: 'c2', name: 'edit_file', err: 'không tìm thấy đoạn cần sửa' }), status: 7 },
  buoc.nhac('ephemeral_message'),
];

module.exports = { DatabaseSync, f, m, vint, buoc, taoPhien, taoDanhSach, PHIEN_MAU, T0 };
