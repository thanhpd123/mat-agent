// Bài thử đọc nhật ký Claude Code (nhat-ky.js). Mẫu: thu/mau/claude-phien.jsonl (tự viết tay, không phải nhật ký thật).
'use strict';
process.env.MAT_AGENT_LANG = 'vi';   // các bài thử kiểm chuỗi tiếng Việt, không phụ thuộc LANG của máy (chạy cả trạm con)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const nk = require('../nhat-ky');

const MAU = fs.readFileSync(path.join(__dirname, 'mau', 'claude-phien.jsonl'), 'utf8').trim().split('\n');
const all = () => { const f = nk.newFormat(); const ev = MAU.flatMap((l) => nk.readLine(f, l)); return { f, ev }; };

test('đọc phiên mẫu thành đúng chuỗi sự kiện', () => {
  const { ev } = all();
  assert.deepEqual(ev.map((e) => e.kind), ['user', 'think', 'text', 'tool', 'result', 'edit', 'result', 'user', 'tool', 'think', 'text']);
  const [user, think, , bash, res, edit] = ev;
  assert.equal(user.text, 'Sửa lỗi đăng nhập ở trang /login');
  assert.equal(user.ts, '2026-11-30T08:00:00.000Z');
  assert.equal(think.text, 'Cần xem API đăng nhập trước.');
  assert.equal(bash.name, 'Bash');
  assert.equal(bash.sub, 'Thử gọi API đăng nhập');
  assert.equal(res.id, 'tu_1');
  assert.equal(res.error, true);
  assert.match(res.text, /Failed to connect/);
  assert.deepEqual(edit.diff, { old: 'if (user = null)', new: 'if (user === null)' });
});

test('bỏ tin isMeta, isSidechain; lệnh /… hiện như tin người dùng', () => {
  const { ev } = all();
  assert.ok(!ev.some((e) => /bỏ qua|sub-agent, không hiện/.test(e.text || '')));
  assert.ok(ev.some((e) => e.kind === 'user' && e.text === '/compact giữ phần đăng nhập'));
  assert.ok(ev.some((e) => e.kind === 'think' && e.hidden), 'redacted_thinking → suy nghĩ ẩn');
});

test('che khoá bí mật trong lệnh', () => {
  const { ev } = all();
  const bash = ev.find((e) => e.name === 'Bash');
  assert.ok(!bash.main.includes('sk-test1234567890'), 'khoá không được lộ ra giao diện');
  assert.match(bash.main, /Bearer •••|sk-•••/);
});

test('toolEvent: từng loại công cụ', () => {
  const home = os.homedir();
  const t = (name, input) => nk.toolEvent({ id: 'x', name, input });
  assert.equal(t('Read', { file_path: path.join(home, 'a', 'b.js'), offset: 20 }).main, `~${path.sep}a${path.sep}b.js  (từ dòng 20)`);
  assert.equal(t('Grep', { pattern: 'TODO', path: '/tmp/x', glob: '*.js' }).main, '"TODO"  trong /tmp/x  [*.js]');
  assert.equal(t('Write', { file_path: '/tmp/a.txt', content: 'a\nb\nc' }).main, '/tmp/a.txt  (3 dòng, file mới/ghi đè)');
  assert.equal(t('Write', { file_path: '/tmp/a.txt', content: '' }).kind, 'edit');
  assert.equal(t('MultiEdit', { file_path: '/tmp/a', edits: [{ old_string: 'a', new_string: 'b' }, { old_string: 'c', new_string: 'd' }] }).diff.new, 'b\n⋯\nd');
  assert.equal(t('Agent', { description: 'tìm file', subagent_type: 'Explore', prompt: 'p' }).main, 'tìm file  [Explore]');
  assert.equal(t('TodoWrite', { todos: [{ content: 'a', status: 'completed' }, { content: 'b', status: 'pending' }] }).detail, '[x] a\n[ ] b');
  assert.equal(t('Skill', { skill: 'ke-hoach', args: 'tạo' }).main, 'ke-hoach tạo');
  assert.equal(t('mcp__x__y', { a: 1 }).main, '{"a":1}');
  const long = t('Bash', { command: 'x'.repeat(700) });
  assert.ok(long.main.length < 700 && long.detail.length === 700);
});

test('userText: thông báo tác vụ nền và thẻ hệ thống', () => {
  assert.deepEqual(nk.userText('<task-notification><summary>Đã chạy xong</summary></task-notification>'), { kind: 'sys', text: 'Thông báo: Đã chạy xong' });
  assert.equal(nk.userText('<system-reminder>nhắc</system-reminder>').kind, 'sys');
  assert.equal(nk.userText('   '), null);
});

test('clip cắt chuỗi dài, ghi số ký tự bị cắt', () => {
  assert.equal(nk.clip('abcdef', 3), 'abc… (+3 ký tự)');
  assert.equal(nk.clip(undefined), '');
});

test('che: các dạng khoá hay gặp', () => {
  const cases = {
    'sk-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAA': 'sk-ant-•••',
    'OPENAI=sk-proj-abcdefghijklmnopqrstu': 'OPENAI=sk-proj-•••',
    'ghp_0123456789abcdefghijABCDEFGHIJ012345': 'ghp_•••',
    'github_pat_11ABCDEFG0123456789_abcdefghij': 'github_pat_•••',
    'AKIAIOSFODNN7EXAMPLE': 'AKIA•••',
    'key=AIzaSyA-1234567890abcdefghijklmnopqrstu': 'key=AIza•••',
    'xoxb-1234567890-abcdefghij': 'xoxb-•••',
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U': 'eyJ•••',
    '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXk\n-----END OPENSSH PRIVATE KEY-----': '-----BEGIN OPENSSH PRIVATE KEY----- ••• -----END-----',
    'sk_live_51Habcdefghijklmnop1234': 'sk_live_•••',
    'npm_abcdefghijklmnopqrstuvwxyz0123456789': 'npm_•••',
    'hf_abcdefghijklmnopqrstuvwxyz0123456789': 'hf_•••',
    'glpat-abcdefghij0123456789': 'glpat-•••',
    'sbp_abcdefghijklmnopqrstuvwxyz0123456789': 'sbp_•••',
    'vcp_abcdefghij0123456789xyz': 'vcp_•••',
    'DB_PASSWORD=hunter2hunter2': 'DB_PASSWORD=•••',
    'export GH_TOKEN="abcdef123456"': 'export GH_TOKEN="•••"',
    'aws_secret_access_key = wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY': 'aws_secret_access_key = •••',
    'postgres://admin:s3cretpw@db.example.com/app': 'postgres://admin:•••@db.example.com/app',
    'https://api.example.com/v1?api_key=abcdef123456&x=1': 'https://api.example.com/v1?api_key=•••&x=1',
  };
  for (const [raw, want] of Object.entries(cases)) assert.equal(nk.che(raw), want, raw);
  for (const ok of ['task-manager-dashboard-component', 'npm run build', 'risk-assessment-framework-v2', 'eyJ ngắn',
    'const password = getPassword()', 'token: string', 'http://localhost:4321/?t=', 'git@github.com:a/b.git', 'TOKEN_TTL=60']) assert.equal(nk.che(ok), ok);
  assert.doesNotThrow(() => nk.toolEvent({ name: 'WebFetch', input: {} }));
  assert.doesNotThrow(() => nk.toolEvent({}));
  const e = nk.cheEvent({ kind: 'edit', main: 'a', diff: { old: 'x', new: 'TOKEN=ghp_0123456789abcdefghijABCDEFGHIJ012345' } });
  assert.equal(e.diff.new, 'TOKEN=ghp_•••');
});

test('định dạng: phiên mẫu không báo, nhật ký hỏng thì báo', () => {
  assert.equal(nk.formatWarning(all().f), '');

  // 1. dòng không phải JSON
  const f1 = nk.newFormat();
  for (const l of MAU) nk.readLine(f1, l.slice(0, -5));
  assert.match(nk.formatWarning(f1), /đổi định dạng.*dòng không đọc được/);

  // 2. JSON được nhưng khuôn tin đổi (content không còn là mảng có type)
  const f2 = nk.newFormat();
  for (let i = 0; i < 10; i++) nk.readLine(f2, JSON.stringify({ type: 'assistant', version: '9.0.0', message: { parts: [{ kind: 'text', value: 'x' }] } }));
  const w2 = nk.formatWarning(f2);
  assert.match(w2, /Claude Code \(bản 9\.0\.0\)/);
  assert.match(w2, /github\.com\/thanhpd123\/mat-agent\/issues/);

  // 3. tin đúng khuôn nhưng đổi tên loại nội dung: không hiện được gì
  const f3 = nk.newFormat();
  for (let i = 0; i < 12; i++) nk.readLine(f3, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_call', name: 'Bash' }] } }));
  assert.match(nk.formatWarning(f3), /12 tin nhưng không hiện được gì/);

  // 4. nhiều dòng nhưng không có tin nào (đổi tên type user/assistant)
  const f4 = nk.newFormat();
  for (let i = 0; i < 25; i++) nk.readLine(f4, JSON.stringify({ type: 'human', message: { content: 'x' } }));
  assert.match(nk.formatWarning(f4), /không thấy tin nào/);

  // 1-2 dòng hỏng lẻ tẻ (ghi dở) thì không báo
  const f5 = nk.newFormat();
  for (const l of MAU) nk.readLine(f5, l);
  nk.readLine(f5, '{"type":"assis');
  assert.equal(nk.formatWarning(f5), '');
});
