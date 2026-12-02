// Bài thử đọc phiên agy (agy.js): file SQLite + protobuf tự tạo (thu/mau/agy-mau.js), không dùng phiên thật.
'use strict';
process.env.MAT_AGENT_LANG = 'vi';   // các bài thử kiểm chuỗi tiếng Việt, không phụ thuộc LANG của máy (chạy cả trạm con)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { DatabaseSync, buoc, taoPhien, taoDanhSach, PHIEN_MAU, f, m, T0 } = require('./mau/agy-mau');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'mat-agent-thu-agy-'));
process.env.GEMINI_DIR = path.join(TMP, '.gemini');   // phải đặt trước khi nạp agy.js
const agy = require('../agy');
const nk = require('../nhat-ky');
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
const skip = !DatabaseSync && 'Node chưa có node:sqlite (cần >= 22.5)';

const ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const CONV = () => path.join(process.env.GEMINI_DIR, 'antigravity-cli', 'conversations');

test('giải mã các bước: hỏi, model (nghĩ, chữ, công cụ, token), kết quả, lỗi, nhắc', { skip }, () => {
  const file = path.join(TMP, 'mot.db');
  taoPhien(file, PHIEN_MAU);
  const { steps, next } = agy.readSteps(file);
  assert.equal(next, 5);
  assert.deepEqual(steps.map((s) => s.type), [14, 15, 132, 15, 132, 101]);
  assert.ok(steps.every((s) => !s.bad));
  assert.equal(steps[0].user, 'Chạy bài thử của dự án');
  assert.equal(steps[0].ts, T0);
  assert.equal(steps[1].think, 'Chạy npm test trước.');
  assert.deepEqual(steps[1].calls[0], { id: 'c1', name: 'run_command', args: { CommandLine: 'npm test', toolSummary: 'chạy bài thử' } });
  assert.deepEqual(steps[1].usage, { input: 1000, cached: 60000, output: 200 });
  assert.equal(steps[2].result, '5 passing', 'bỏ 2 dòng Created At/Completed At');
  assert.equal(steps[2].error, false);
  assert.equal(steps[4].error, true);
  assert.equal(steps[4].result, 'không tìm thấy đoạn cần sửa');
  assert.equal(steps[5].reminder, 'ephemeral_message');
});

test('sự kiện giao diện: tên công cụ agy đổi sang kiểu Claude', { skip }, () => {
  const file = path.join(TMP, 'hai.db');
  taoPhien(file, PHIEN_MAU);
  const ev = agy.readSteps(file).steps.flatMap((s) => agy.toEvents(s, nk));
  assert.deepEqual(ev.map((e) => e.kind), ['user', 'think', 'text', 'tool', 'result', 'edit', 'result', 'sys']);
  const bash = ev[3];
  assert.equal(bash.name, 'Bash');
  assert.equal(bash.main, 'npm test');
  assert.equal(bash.sub, 'chạy bài thử');
  assert.deepEqual(ev[5].diff, { old: 'var', new: 'const' });
  assert.equal(ev[6].error, true);
  assert.equal(ev[7].text, 'Nhắc hệ thống: ephemeral message');
});

test('asClaude: các công cụ khác', () => {
  assert.deepEqual(agy.asClaude({ id: 'x', name: 'read_file', args: { Path: '/a', StartLine: 3 } }), { id: 'x', name: 'Read', input: { file_path: '/a', offset: 3 } });
  assert.equal(agy.asClaude({ id: 'x', name: 'update_steps', args: { steps: [{ title: 'a', status: 'done' }] } }).input.todos[0].status, 'completed');
  assert.equal(agy.asClaude({ id: 'x', name: 'call_mcp_tool', args: { ServerName: 'chrome', ToolName: 'click', Arguments: '{"x":1}' } }).name, 'mcp__chrome__click');
  assert.deepEqual(agy.asClaude({ id: 'x', name: 'call_mcp_tool', args: { ServerName: 's', ToolName: 't', Arguments: '{"x":1}' } }).input, { x: 1 });
  assert.equal(agy.asClaude({ id: 'x', name: 'lam_gi_moi', args: { a: 1 } }).name, 'lam_gi_moi');
});

test('bước đang chạy dở: dừng lại, đọc tiếp lần sau; phiên đã dừng thì đọc hết', { skip }, () => {
  const file = path.join(TMP, 'do-dang.db');
  const steps = [...PHIEN_MAU.slice(0, 2), { ...PHIEN_MAU[2], status: 1 }, PHIEN_MAU[3]];
  taoPhien(file, steps);
  const a = agy.readSteps(file);
  assert.equal(a.steps.length, 2);
  assert.equal(a.next, 1);
  const b = agy.readSteps(file, a.next, { stale: true });
  assert.equal(b.steps.length, 2);
  assert.equal(b.next, 3);
  assert.equal(agy.readSteps(file, -1, { limit: 1, stale: true }).steps.length, 1, 'limit: chỉ lấy bước cuối');
});

test('bước hỏng được đánh dấu bad (để báo đổi định dạng)', { skip }, () => {
  const file = path.join(TMP, 'hong.db');
  taoPhien(file, [
    { type: 14, payload: Buffer.from([0xff, 0xff, 0xff]) },                   // không phải protobuf
    { type: 15, payload: m(f(5, m()), f(21, m(f(1, 'chữ ở trường mới')))) },   // trường 20 đổi số
    buoc.user('bình thường'),
    { type: 999, payload: m(f(1, 'loại lạ: không tính')) },
  ]);
  const st = agy.readSteps(file).steps;
  assert.deepEqual(st.map((s) => s.bad), [true, true, false, false]);
  assert.deepEqual(st.map((s) => s.known), [true, true, true, false]);
});

test('danh sách phiên: tiêu đề, thư mục, bỏ phiên con', { skip }, async () => {
  const sub = 'aaaaaaaa-bbbb-4ccc-8ddd-000000000001';
  taoPhien(path.join(CONV(), ID + '.db'), PHIEN_MAU);
  taoPhien(path.join(CONV(), sub + '.db'), PHIEN_MAU);
  fs.writeFileSync(path.join(CONV(), 'khong-phai-id.db'), '');
  const duAn = path.join(path.parse(TMP).root, 'tmp', 'du-an');   // Windows: C:\tmp\du-an ↔ file:///C:/tmp/du-an
  taoDanhSach(path.join(process.env.GEMINI_DIR, 'antigravity-cli', 'conversation_summaries.db'), [
    { id: ID, title: 'Chạy   bài thử', ws: [pathToFileURL(duAn).href] },
    { id: sub, title: 'con', depth: 1, parent: ID },
  ]);
  const list = await agy.listAgySessions();
  assert.equal(list.length, 1);
  assert.equal(list[0].id, ID);
  assert.equal(list[0].agent, 'agy');
  assert.equal(list[0].title, 'Chạy bài thử');
  assert.equal(list[0].cwdAbs, duAn);
  assert.ok(list[0].mtime > 0);
});
