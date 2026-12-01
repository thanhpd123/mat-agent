// Mắt Agent — đọc phiên của Antigravity CLI (agy) và Antigravity.
// agy lưu mỗi phiên là 1 file SQLite: ~/.gemini/antigravity-cli/conversations/<id>.db, bảng `steps`,
// mỗi bước là 1 khối protobuf (không có schema công khai; số trường dưới đây dò từ nhật ký thật, 11/2026).
//   bước 14  = người dùng hỏi        19.2 chữ
//   bước 15  = model trả lời          20.1 chữ, 20.3 suy nghĩ, 20.7 gọi công cụ (1 id, 2 tên, 3 JSON tham số); 5.9 token
//   bước 132 = kết quả công cụ        5.4 lệnh gọi, 140.2.1 kết quả chữ, 31.2 lỗi
//   bước 101 = lời nhắc hệ thống      114.3 tên
//   status: 3 xong, 6 huỷ, 7 lỗi; 0/1/2/4 đang chạy hoặc chờ cho phép.
// Danh sách phiên + tiêu đề: conversation_summaries.db cùng thư mục.
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { fileURLToPath } = require('url');
const { dbg } = require('./nhat-ky');
const { t: tr } = require('./i18n');
let DatabaseSync = null;
try { ({ DatabaseSync } = require('node:sqlite')); } catch {}   // Node < 22.5 không có: bỏ qua agy

const HOME = os.homedir();
const GEMINI = process.env.GEMINI_DIR || path.join(HOME, '.gemini');
const BASES = [path.join(GEMINI, 'antigravity-cli'), path.join(GEMINI, 'antigravity')];
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ---------- protobuf thô ----------
function varint(b, p) {
  let r = 0, m = 1;
  for (;;) { if (p >= b.length) throw new Error('pb'); const x = b[p++]; r += (x & 127) * m; m *= 128; if (!(x & 128)) break; }
  return [r, p];
}
function fields(b) {
  const out = []; let p = 0;
  while (p < b.length) {
    let k; [k, p] = varint(b, p);
    const f = Math.floor(k / 8), w = k & 7; let v;
    if (!f) throw new Error('pb');
    if (w === 0) [v, p] = varint(b, p);
    else if (w === 1) { v = null; p += 8; }
    else if (w === 5) { v = null; p += 4; }
    else if (w === 2) { let l; [l, p] = varint(b, p); v = b.subarray(p, p + l); p += l; if (p > b.length) throw new Error('pb'); }
    else throw new Error('pb');
    out.push([f, v]);
  }
  return out;
}
const msg = (b) => { if (!b || !Buffer.isBuffer(b)) return []; try { return fields(b); } catch { return []; } };
const has = (fs_, n) => fs_.some((y) => y[0] === n);
// Trường bắt buộc theo loại bước: thiếu = agy có thể đã đổi định dạng (đếm để báo, xem nhat-ky.js formatWarning).
const NEED = { 14: (t) => has(t, 19), 15: (t) => has(t, 20), 132: (t, meta) => has(meta, 4), 101: (t) => has(t, 114) };
const one = (fs_, n) => { const x = fs_.find((y) => y[0] === n); return x ? x[1] : undefined; };
const many = (fs_, n) => fs_.filter((y) => y[0] === n).map((y) => y[1]);
const str = (b) => (Buffer.isBuffer(b) ? b.toString('utf8') : '');
const num = (v) => (typeof v === 'number' ? v : 0);
function stamp(b) { const t = msg(b); const s = num(one(t, 1)); return s ? s * 1000 + Math.floor(num(one(t, 2)) / 1e6) : 0; }
function json(s) { try { return JSON.parse(s); } catch { return {}; } }

// Dòng đầu kết quả công cụ luôn là "Created At: …\nCompleted At: …" → bỏ.
const stripHead = (t) => t.replace(/^Created At: [^\n]*\n(Completed At: [^\n]*\n)?/, '');

function decodeStep(row) {
  const raw = Buffer.from(row.step_payload || []);
  let top, bad = false;
  try { top = fields(raw); } catch (e) { top = []; bad = true; dbg(`agy bước ${row.idx} không giải mã được`, e); }
  const meta = msg(one(top, 5));
  if (!bad && NEED[row.step_type] && !NEED[row.step_type](top, meta)) { bad = true; dbg(`agy bước ${row.idx} (loại ${row.step_type}) thiếu trường`, ''); }
  let ts = 0; for (const n of [1, 6, 7, 8, 32]) { ts = stamp(one(meta, n)); if (ts) break; }
  const st = { idx: row.idx, type: row.step_type, status: row.status, ts, bad, known: !!NEED[row.step_type] };
  if (row.step_type === 14) {
    st.user = str(one(msg(one(top, 19)), 2));
  } else if (row.step_type === 15) {
    const r = msg(one(top, 20));
    st.text = str(one(r, 1));
    st.think = str(one(r, 3));
    st.calls = many(r, 7).map((c) => { const f = msg(c); return { id: str(one(f, 1)), name: str(one(f, 2)), args: json(str(one(f, 3))) }; });
    const u = msg(one(meta, 9));
    st.usage = { input: num(one(u, 2)), cached: num(one(u, 5)), output: num(one(u, 3)) };
  } else if (row.step_type === 132) {
    const c = msg(one(meta, 4));
    st.call = { id: str(one(c, 1)), name: str(one(c, 2)), args: json(str(one(c, 3))) };
    const out = msg(one(msg(one(top, 140)), 2));
    st.result = stripHead(str(one(out, 1)));
    const err = str(one(msg(one(top, 31)), 2));
    st.error = row.status === 7 || !!err;
    if (err) st.result = err;
    else if (row.status === 6 && !st.result) { st.result = tr('agy.cancelled'); st.error = true; }
  } else if (row.step_type === 101) {
    st.reminder = str(one(msg(one(top, 114)), 3));
  }
  return st;
}
const TERMINAL = (s) => s === 3 || s >= 5;

// Đọc các bước sau `after`. Dừng ở bước đang chạy dở (đọc lại lần sau) trừ khi phiên đã dừng (`stale`).
// Trả về { steps, next } với next = idx cuối đã đọc xong.
function readSteps(file, after = -1, { stale = false, limit = 0 } = {}) {
  if (!DatabaseSync) return { steps: [], next: after };
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    let rows;
    if (limit && after < 0) rows = db.prepare('select * from (select idx, step_type, status, step_payload from steps order by idx desc limit ?) order by idx').all(limit);
    else rows = db.prepare('select idx, step_type, status, step_payload from steps where idx > ? order by idx').all(after);
    const steps = []; let next = after;
    for (const r of rows) {
      if (!stale && !TERMINAL(r.status)) break;
      steps.push(decodeStep(r)); next = r.idx;
    }
    return { steps, next };
  } finally { db.close(); }
}

// ---------- Đổi công cụ agy sang tên/tham số kiểu Claude (giao diện + cảnh báo dùng chung) ----------
function asClaude(c) {
  const a = c.args || {};
  switch (c.name) {
    case 'read_file': return { id: c.id, name: 'Read', input: { file_path: a.Path, offset: a.StartLine } };
    case 'run_command': return { id: c.id, name: 'Bash', input: { command: a.CommandLine, description: a.toolSummary } };
    case 'edit_file': return { id: c.id, name: 'Edit', input: { file_path: a.Path, old_string: a.Target, new_string: a.Replacement } };
    case 'write_file': return { id: c.id, name: 'Write', input: { file_path: a.Path, content: a.Content } };
    case 'search_web': return { id: c.id, name: 'WebSearch', input: { query: a.query + (a.domain ? ` (${a.domain})` : '') } };
    case 'update_steps': return { id: c.id, name: 'TodoWrite', input: { todos: (a.steps || []).map((s) => ({ content: s.title, status: s.status === 'done' ? 'completed' : s.status === 'in_progress' ? 'in_progress' : 'pending' })) } };
    case 'invoke_subagent': return { id: c.id, name: 'Agent', input: { description: a.Name || a.AgentName || a.name || a.Description || '', prompt: a.Prompt || a.Task || a.prompt || JSON.stringify(a) } };
    case 'call_mcp_tool': {
      let input = a.Arguments; if (typeof input === 'string') input = json(input);
      return { id: c.id, name: `mcp__${a.ServerName || '?'}__${a.ToolName || '?'}`, input: input || {} };
    }
    default: return { id: c.id, name: c.name, input: a };
  }
}

// Bước → sự kiện giao diện (cùng dạng normalize() của Claude trong server.js).
function toEvents(st, { toolEvent, clip }) {
  const ts = st.ts ? new Date(st.ts).toISOString() : undefined;
  const out = [];
  if (st.type === 14 && st.user.trim()) out.push({ kind: 'user', text: clip(st.user.trim()) });
  else if (st.type === 15) {
    if (st.think.trim()) out.push({ kind: 'think', text: clip(st.think) });
    if (st.text.trim()) out.push({ kind: 'text', text: clip(st.text, 8000) });
    for (const c of st.calls) out.push(toolEvent(asClaude(c)));
  } else if (st.type === 132) out.push({ kind: 'result', id: st.call.id, text: clip(st.result, 3000), error: st.error });
  else if (st.type === 101 && st.reminder) out.push({ kind: 'sys', text: tr('agy.reminder') + st.reminder.replace(/_/g, ' ') });
  for (const e of out) e.ts = ts;
  return out;
}

// ---------- Danh sách phiên ----------
// agy ghi vào file -wal khi đang chạy. Mở chỉ đọc cũng tạo -wal rỗng (chuẩn SQLite, vô hại) → chỉ tính -wal có dữ liệu.
async function mtimeOf(file) {
  let m = 0;
  try { m = (await fsp.stat(file)).mtimeMs; } catch {}
  try { const w = await fsp.stat(file + '-wal'); if (w.size > 0) m = Math.max(m, w.mtimeMs); } catch {}
  return m;
}
const sumCache = new Map(); // base -> { mtime, rows: Map(id -> row) }
async function summaries(base) {
  const file = path.join(base, 'conversation_summaries.db');
  const mtime = await mtimeOf(file);
  const c = sumCache.get(base);
  if (c && c.mtime === mtime) return c.rows;
  const rows = new Map();
  if (mtime && DatabaseSync) {
    try {
      const db = new DatabaseSync(file, { readOnly: true });
      try {
        for (const r of db.prepare('select conversation_id id, title, preview, workspace_uris ws, nesting_depth depth, parent_conversation_id parent from conversation_summaries').all()) rows.set(r.id, r);
      } finally { db.close(); }
    } catch (e) { dbg('agy conversation_summaries.db', e); }
  }
  sumCache.set(base, { mtime, rows });
  return rows;
}
function cwdOf(ws) {
  try { const u = JSON.parse(ws)[0]; return u ? fileURLToPath(u) : ''; } catch { return ''; }
}
async function listAgySessions() {
  if (!DatabaseSync) return [];
  const found = [];
  for (const base of BASES) {
    const dir = path.join(base, 'conversations');
    let files = [];
    try { files = await fsp.readdir(dir); } catch { continue; }
    const sums = await summaries(base);
    for (const f of files) {
      if (!f.endsWith('.db') || !ID_RE.test(f.slice(0, -3))) continue;
      const id = f.slice(0, -3), file = path.join(dir, f);
      const s = sums.get(id);
      if (s && (s.depth > 0 || s.parent)) continue;    // phiên con (sub-agent): bỏ, giống Claude
      const title = (s?.title || s?.preview || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      found.push({ id, file, agent: base.endsWith('-cli') ? 'agy' : 'antigravity', cwdAbs: cwdOf(s?.ws), title, mtime: await mtimeOf(file) });
    }
  }
  return found;
}

module.exports = { listAgySessions, readSteps, decodeStep, toEvents, asClaude, mtimeOf, available: !!DatabaseSync };
