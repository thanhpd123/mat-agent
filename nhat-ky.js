// Mắt Agent — đọc nhật ký Claude Code (~/.claude/projects/*/<id>.jsonl) thành sự kiện cho giao diện,
// che chuỗi giống khoá bí mật, đếm dòng không đọc được (Claude Code đổi định dạng thì báo thay vì im lặng).
// Định dạng nhật ký không được công bố: dò từ nhật ký thật (Claude Code 2.x, 11/2026).
'use strict';
const os = require('os');

const HOME = os.homedir();
const CLIP = 4000;            // cắt chuỗi dài để giao diện nhẹ
const DEBUG = process.argv.includes('--debug') || !!process.env.MAT_AGENT_DEBUG;
// Lỗi bị bỏ qua (đọc file, giải mã) chỉ in ra khi chạy với --debug.
function dbg(where, e) { if (DEBUG) console.error(`  [debug] ${where}: ${e && e.message ? e.message : e}`); }

// ---------- Che khoá bí mật (chỉ trên giao diện, file nhật ký không đổi) ----------
const SECRETS = [
  [/-----BEGIN ([A-Z ]*)PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '-----BEGIN $1PRIVATE KEY----- ••• -----END-----'],
  [/\b(sk-(?:ant-|proj-)?)[A-Za-z0-9_-]{16,}/g, '$1•••'],           // Anthropic, OpenAI
  [/\b(gh[pousr]_)[A-Za-z0-9]{20,}/g, '$1•••'],                    // GitHub
  [/\b(github_pat_)[A-Za-z0-9_]{20,}/g, '$1•••'],
  [/\b((?:AKIA|ASIA))[0-9A-Z]{16}\b/g, '$1•••'],                   // AWS
  [/\b(AIza)[0-9A-Za-z_-]{35}/g, '$1•••'],                         // Google API
  [/\b(xox[abprs]-)[A-Za-z0-9-]{10,}/g, '$1•••'],                  // Slack
  [/\b(eyJ)[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '$1•••'], // JWT
  [/(Bearer\s+)[A-Za-z0-9._~+/-]{20,}=*/g, '$1•••'],
];
let cheBat = true;
const setChe = (v) => { cheBat = !!v; };
function che(s) {
  if (!cheBat || !s) return s;
  for (const [re, to] of SECRETS) s = s.replace(re, to);
  return s;
}
// Che mọi chuỗi giao diện sẽ hiện của 1 sự kiện (đường dẫn, lệnh, kết quả…).
function cheEvent(e) {
  if (!cheBat) return e;
  for (const f of ['main', 'sub', 'detail', 'text']) if (typeof e[f] === 'string') e[f] = che(e[f]);
  if (e.diff) e.diff = { old: che(e.diff.old), new: che(e.diff.new) };
  return e;
}

// ---------- Tiện ích ----------
const clip = (s, n = CLIP) => { s = che(String(s ?? '')); return s.length > n ? s.slice(0, n) + `… (+${s.length - n} ký tự)` : s; };
const rel = (p) => { p = String(p ?? ''); return p.startsWith(HOME) ? '~' + p.slice(HOME.length) : p; };
function flatten(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => (c.type === 'text' ? c.text : c.type === 'image' ? '[ảnh]' : '')).join('\n');
  return '';
}

// ---------- Chuẩn hoá nhật ký Claude thành sự kiện ----------
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'Write', 'NotebookEdit']);
function toolEvent(item) {
  const i = item.input || {};
  const ev = { kind: EDIT_TOOLS.has(item.name) ? 'edit' : 'tool', id: item.id, name: item.name, main: '', sub: '', detail: '' };
  switch (item.name) {
    case 'Bash': ev.main = clip(i.command, 600); ev.sub = i.description || ''; if ((i.command || '').length > 600) ev.detail = clip(i.command); break;
    case 'Read': ev.main = rel(i.file_path) + (i.offset ? `  (từ dòng ${i.offset})` : ''); break;
    case 'Edit': ev.main = rel(i.file_path); ev.diff = { old: clip(i.old_string, 2000), new: clip(i.new_string, 2000) }; break;
    case 'MultiEdit': ev.main = rel(i.file_path) + `  (${(i.edits || []).length} chỗ)`; ev.diff = { old: clip((i.edits || []).map((e) => e.old_string).join('\n⋯\n'), 2000), new: clip((i.edits || []).map((e) => e.new_string).join('\n⋯\n'), 2000) }; break;
    case 'Write': ev.main = rel(i.file_path) + `  (${String(i.content || '').split('\n').length} dòng, file mới/ghi đè)`; ev.detail = clip(i.content, 2000); break;
    case 'Grep': ev.main = `"${i.pattern}"` + (i.path ? `  trong ${rel(i.path)}` : '') + (i.glob ? `  [${i.glob}]` : ''); break;
    case 'Glob': ev.main = i.pattern + (i.path ? `  trong ${rel(i.path)}` : ''); break;
    case 'WebFetch': ev.main = i.url; ev.sub = clip(i.prompt, 200); break;
    case 'WebSearch': ev.main = i.query; break;
    case 'Agent': case 'Task': ev.main = (i.description || '') + (i.subagent_type ? `  [${i.subagent_type}]` : ''); ev.detail = clip(i.prompt); break;
    case 'TodoWrite': ev.main = `${(i.todos || []).length} việc`; ev.detail = (i.todos || []).map((t) => `${t.status === 'completed' ? '[x]' : t.status === 'in_progress' ? '[~]' : '[ ]'} ${t.content}`).join('\n'); break;
    case 'Skill': ev.main = i.skill + (i.args ? ` ${i.args}` : ''); break;
    default: ev.main = clip(JSON.stringify(i), 300); if (JSON.stringify(i).length > 300) ev.detail = clip(JSON.stringify(i, null, 2));
  }
  return ev;
}
function userText(t) {
  t = String(t).trim();
  if (!t) return null;
  const cmd = t.match(/<command-name>([^<]*)<\/command-name>/);
  if (cmd) { const a = t.match(/<command-args>([^<]*)<\/command-args>/); return { kind: 'user', text: cmd[1] + (a && a[1] ? ' ' + a[1] : '') }; }
  const sum = t.match(/<summary>([^<]*)<\/summary>/);
  if (t.startsWith('<task-notification')) return { kind: 'sys', text: 'Thông báo: ' + (sum ? sum[1] : 'tác vụ nền') };
  if (t.startsWith('<')) return { kind: 'sys', text: clip(t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), 300) };
  return { kind: 'user', text: clip(t) };
}
function normalize(o) {
  if (!o || o.isMeta || o.isSidechain) return [];
  const ts = o.timestamp;
  const out = [];
  const content = o.message?.content;
  if (o.type === 'user') {
    if (typeof content === 'string') { const e = userText(content); if (e) out.push(e); }
    else if (Array.isArray(content)) {
      for (const c of content) {
        if (c.type === 'tool_result') out.push({ kind: 'result', id: c.tool_use_id, text: clip(flatten(c.content), 3000), error: !!c.is_error });
        else if (c.type === 'text') { const e = userText(c.text); if (e) out.push(e); }
        else if (c.type === 'image') out.push({ kind: 'user', text: '[ảnh]' });
      }
    }
  } else if (o.type === 'assistant' && Array.isArray(content)) {
    for (const c of content) {
      if (c.type === 'thinking' && c.thinking) out.push({ kind: 'think', text: clip(c.thinking) });
      else if (c.type === 'thinking' || c.type === 'redacted_thinking') out.push({ kind: 'think', hidden: true });
      else if (c.type === 'text' && c.text?.trim()) out.push({ kind: 'text', text: clip(c.text, 8000) });
      else if (c.type === 'tool_use') out.push(toolEvent(c));
    }
  }
  for (const e of out) e.ts = ts;
  return out;
}

// ---------- Kiểm định dạng: đếm dòng không đọc được ----------
// lines: số dòng đã đọc, bad: dòng hỏng (không phải JSON, hoặc tin user/assistant sai khuôn),
// msgs: số tin user/assistant, events: số sự kiện hiện được, ver: bản Claude Code ghi trong nhật ký.
const newFormat = () => ({ lines: 0, bad: 0, msgs: 0, events: 0, ver: '' });
function shapeOk(o) {
  const c = o.message?.content;
  if (o.type === 'user') return typeof c === 'string' || (Array.isArray(c) && c.every((x) => x && typeof x.type === 'string'));
  return Array.isArray(c) && c.every((x) => x && typeof x.type === 'string');
}
// Đọc 1 dòng nhật ký: trả về sự kiện, cập nhật bộ đếm f.
function readLine(f, line) {
  f.lines++;
  let o;
  try { o = JSON.parse(line); } catch (e) { f.bad++; dbg('dòng nhật ký không phải JSON', e); return []; }
  if (!o || typeof o !== 'object') { f.bad++; return []; }
  if (typeof o.version === 'string') f.ver = o.version;
  if (o.type === 'user' || o.type === 'assistant') {
    f.msgs++;
    if (!shapeOk(o)) { f.bad++; return []; }
  }
  let ev;
  try { ev = normalize(o); } catch (e) { f.bad++; dbg('normalize', e); return []; }
  f.events += ev.length;
  return ev;
}
const ISSUES = 'https://github.com/thanhpd123/mat-agent/issues';
// Trả về câu cảnh báo khi phần lớn nhật ký không đọc được, không thì ''.
// agent: 'Claude Code' | 'agy'… ; ver: bản agent nếu biết.
function formatWarning(f, agent = 'Claude Code') {
  const why =
    f.lines >= 20 && f.msgs === 0 ? `${f.lines} dòng nhưng không thấy tin nào` :
    f.msgs >= 10 && f.events === 0 ? `${f.msgs} tin nhưng không hiện được gì` :
    f.bad >= 3 && f.bad * 5 >= f.lines ? `${f.bad}/${f.lines} dòng không đọc được` : '';
  if (!why) return '';
  return `${agent}${f.ver ? ` (bản ${f.ver})` : ''} có thể đã đổi định dạng nhật ký: ${why}. ` +
    `Cập nhật Mắt Agent, hoặc báo lỗi ở ${ISSUES} (ghi bản ${agent}, không cần gửi nhật ký).`;
}

module.exports = { HOME, CLIP, dbg, che, cheEvent, setChe, clip, rel, flatten, toolEvent, userText, normalize, newFormat, readLine, formatWarning, ISSUES };
