// Mắt Agent — "sức khoẻ phiên": đếm token/lượt từ nhật ký Claude/agy và cảnh báo khi dùng AI sai cách.
// Dùng chung cho giao diện (thanh sức khoẻ) và trạm chạy nền (thông báo màn hình qua notify-send).
'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const agy = require('./agy');
const { che, dbg, rel } = require('./nhat-ky');
const { t } = require('./i18n');

// Ngưỡng mặc định, chọn theo số liệu 45 phiên thật tháng 11/2026 (lượt đầu phiên nào cũng ~60k sẵn).
const DEFAULTS = {
  bat: true,               // false = tắt hẳn thông báo màn hình (thanh sức khoẻ vẫn chạy)
  ctxVang: 150000,         // context vượt mức này: nên /compact hoặc mở phiên mới
  ctxDo: 250000,           // context vượt mức này: rất tốn, mỗi lượt đọc lại cả đống
  luotGoi: 120,            // số lần gọi model trong 1 phiên
  luotDau: 75000,          // context ngay lượt đầu (MCP/skill/CLAUDE.md nạp thừa). Bình thường ~60k
  tongToken: 20000000,     // tổng token đã xử lý trong phiên (ước tính)
  loiLap: 3,               // cùng 1 lệnh/file lỗi lặp lại bấy nhiêu lần
  trinhDuyet: 15,          // số lần gọi công cụ trình duyệt (Chrome MCP, computer use…)
  anh: 8,                  // số ảnh chụp màn hình trả về
  subagent: 8,             // số sub-agent đã mở. Sub-agent được khuyên dùng để giữ context gọn, chỉ báo khi quá nhiều
  ketQuaLon: 100000,       // 1 kết quả công cụ dài hơn bấy nhiêu ký tự (~25k token)
  docLai: 3,               // cùng 1 file bị Read đọc lặp lại bấy nhiêu lần
  docTo: 30000,            // Read đọc nguyên file (không offset/limit) dài hơn bấy nhiêu ký tự (~7.5k token)
  xoaLieu: true,           // cảnh báo lệnh nguy hiểm (rm -rf, curl/wget | sh, diff | head ngay trước lệnh xoá)
  khongGoiYHaModel: false, // true = luật tongToken không gợi ý hạ model (Sonnet/model nhẹ) hay /effort
};
const notes = () => ({ _ghi_chu: t('cfgNote') });

function loadConfig(confDir) {
  const f = path.join(confDir, 'canh-bao.json');
  let user = {};
  try { user = JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch (e) {
    if (e.code === 'ENOENT') { try { fs.mkdirSync(confDir, { recursive: true }); fs.writeFileSync(f, JSON.stringify({ ...notes(), ...DEFAULTS }, null, 2) + '\n'); } catch {} }
    else console.error(t('cfgBad', e.message));
  }
  const cfg = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (typeof user[k] === typeof DEFAULTS[k]) cfg[k] = user[k];
  return { cfg, file: f };
}

const k = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);
const BROWSER_RE = /claude-in-chrome|Claude_Browser|computer-use|computer_|playwright|puppeteer/i;
const RM_RF_RE = /(?:^|[;&|\n(]\s*)(?:sudo\s+)?rm\s+(?:-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|-[a-zA-Z]*r\b[^;&|\n]*-[a-zA-Z]*f|-[a-zA-Z]*f\b[^;&|\n]*-[a-zA-Z]*r|--recursive\b[^;&|\n]*--force|--force\b[^;&|\n]*--recursive)\b/;
const CURL_PIPE_RE = /(?:^|[;&|\n(]\s*)(?:curl|wget)\b[^;&\n]*(?<!\|)\|(?!\|)\s*(?:sudo\s+)?(?:\/(?:usr\/)?bin\/)?(?:ba)?sh\b/;
const DIFF_HEAD_RE = /(?:^|[;&|\n(]\s*)diff\b[^;&\n]*\|\s*head\b/;
const DEL_CMD_RE = /(?:^|[;&|\n(]\s*)(?:sudo\s+)?(?:rm\b|(?:gio\s+)?trash(?:-put)?\b|rmtrash\b)/;

// Luật cảnh báo: mỗi luật 1 lần/phiên. test(s, cfg) trả về chữ cảnh báo hoặc rỗng.
// Lời khuyên lấy từ tài liệu chính thức, xem docs/dung-ai-dung-cach.md (bảng cuối trang).
const RULES = [
  { kind: 'ctxDo', level: 'do', test: (s, c) => s.ctx > c.ctxDo && t('rule.ctxDo', { ctx: k(s.ctx) }) },
  { kind: 'ctxVang', level: 'vang', test: (s, c) => s.ctx > c.ctxVang && s.ctx <= c.ctxDo && t('rule.ctxVang', { ctx: k(s.ctx) }) },
  { kind: 'luotDau', level: 'vang', test: (s, c) => s.first > c.luotDau && t('rule.luotDau', { first: k(s.first), agy: s.agy }) },
  { kind: 'luotGoi', level: 'vang', test: (s, c) => s.calls > c.luotGoi && t('rule.luotGoi', { calls: s.calls, agy: s.agy }) },
  { kind: 'tongToken', level: 'vang', test: (s, c) => s.total > c.tongToken && t('rule.tongToken', { total: k(s.total), agy: s.agy, giuModel: c.khongGoiYHaModel }) },
  { kind: 'loiLap', level: 'do', test: (s, c) => s.worstErr.n >= c.loiLap && t('rule.loiLap', { n: s.worstErr.n, key: s.worstErr.key }) },
  { kind: 'trinhDuyet', level: 'vang', test: (s, c) => s.browser > c.trinhDuyet && t('rule.trinhDuyet', { n: s.browser }) },
  { kind: 'anh', level: 'vang', test: (s, c) => s.imgs > c.anh && t('rule.anh', { n: s.imgs }) },
  { kind: 'subagent', level: 'vang', test: (s, c) => s.sub >= c.subagent && t('rule.subagent', { n: s.sub, agy: s.agy }) },
  { kind: 'ketQuaLon', level: 'vang', test: (s, c) => s.maxRes > c.ketQuaLon && t('rule.ketQuaLon', { chars: k(s.maxRes), tokens: k(Math.round(s.maxRes / 4)) }) },
  { kind: 'docLai', level: 'vang', test: (s, c) => s.worstRead.n >= c.docLai && t('rule.docLai', { n: s.worstRead.n, file: shortPath(s.worstRead.file) }) },
  { kind: 'docTo', level: 'vang', test: (s, c) => s.worstBigRead.len > c.docTo && t('rule.docTo', { file: shortPath(s.worstBigRead.file), chars: k(s.worstBigRead.len), tokens: k(Math.round(s.worstBigRead.len / 4)) }) },
  { kind: 'xoaLieu', level: 'do', test: (s, c) => c.xoaLieu && s.risky && (
    s.risky.why === 'diffHead' ? t('rule.xoaLieu.diffHead', { cmd: s.risky.cmd }) :
    s.risky.why === 'curlPipe' ? t('rule.xoaLieu.curlPipe', { cmd: s.risky.cmd }) :
    t('rule.xoaLieu.rmRf', { cmd: s.risky.cmd })) },
];

function newStats() {
  return { pos: 0, carry: '', seen: new Set(), toolKey: new Map(), errCount: new Map(),
    readCount: new Map(), readFull: new Map(),
    calls: 0, prompts: 0, first: 0, ctx: 0, peak: 0, total: 0, sub: 0, browser: 0, imgs: 0, maxRes: 0, errors: 0,
    worstErr: { n: 0, key: '' }, worstRead: { n: 0, file: '' }, worstBigRead: { len: 0, file: '' },
    risky: null, lastDiffHead: false,
    alerts: [], fired: new Set(), ver: 0 };
}
const shortPath = (p) => rel(p).replace(/\s+/g, ' ').trim().slice(0, 80);
function trackRead(s, id, input, agyArgs) {
  const fp = String(input?.file_path || '').trim();
  if (!fp) return;
  // Claude dùng offset/limit; agy (read_file) dùng StartLine (-> offset), EndLine, ByteOffset.
  const hasRange = input.offset != null || input.limit != null ||
    (agyArgs && (agyArgs.EndLine != null || agyArgs.ByteOffset != null));
  // Đếm theo file + đoạn: đọc lần lượt các đoạn khác nhau của 1 file là cách làm đúng, không tính là đọc lại.
  const key = [fp, input.offset, input.limit, agyArgs?.EndLine, agyArgs?.ByteOffset].join('|');
  const n = (s.readCount.get(key) || 0) + 1;
  s.readCount.set(key, n);
  if (n > s.worstRead.n) s.worstRead = { n, file: fp };
  if (!hasRange && id) s.readFull.set(id, fp);
}
function finishRead(s, id, len, isErr) {
  const fp = s.readFull.get(id);
  if (!fp) return;
  s.readFull.delete(id);
  if (!isErr && len > s.worstBigRead.len) s.worstBigRead = { len, file: fp };
}
function trackBash(s, input) {
  const cmd = String(input?.command || '');
  if (!cmd.trim()) return;
  const short = cmd.replace(/\s+/g, ' ').trim().slice(0, 80);
  const mDiff = cmd.match(DIFF_HEAD_RE);
  const diffThenDel = !!(mDiff && DEL_CMD_RE.test(cmd.slice(mDiff.index + mDiff[0].length)));
  if (!s.risky) {
    if ((s.lastDiffHead && DEL_CMD_RE.test(cmd)) || diffThenDel) s.risky = { why: 'diffHead', cmd: short };
    else if (RM_RF_RE.test(cmd)) s.risky = { why: 'rmRf', cmd: short };
    else if (CURL_PIPE_RE.test(cmd)) s.risky = { why: 'curlPipe', cmd: short };
  }
  s.lastDiffHead = !!mDiff;
}
function toolKeyOf(c) {
  const i = c.input || {};
  const what = i.command || i.file_path || i.url || i.pattern || i.query || '';
  const w = String(what).replace(/\s+/g, ' ').trim().slice(0, 80);
  return w ? `${c.name}: ${w}` : c.name;
}
function textLen(content) {
  if (typeof content === 'string') return content.length;
  if (Array.isArray(content)) return content.reduce((n, x) => n + (x.type === 'text' ? (x.text || '').length : 0), 0);
  return 0;
}
function eat(s, o) {
  if (!o || o.isSidechain) return;
  const content = o.message?.content;
  if (o.type === 'assistant') {
    const u = o.message?.usage, mid = o.message?.id;
    if (u && mid && !s.seen.has(mid)) {
      s.seen.add(mid);
      const ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      if (ctx > 0) {
        if (!s.calls) s.first = ctx;
        s.calls++; s.ctx = ctx; s.peak = Math.max(s.peak, ctx); s.total += ctx + (u.output_tokens || 0);
      }
    }
    if (Array.isArray(content)) for (const c of content) {
      if (c.type !== 'tool_use') continue;
      if (c.name === 'Agent' || c.name === 'Task') s.sub++;
      if (BROWSER_RE.test(c.name)) s.browser++;
      if (c.name === 'Read') trackRead(s, c.id, c.input);
      if (c.name === 'Bash') trackBash(s, c.input);
      s.toolKey.set(c.id, toolKeyOf(c));
    }
  } else if (o.type === 'user') {
    if (typeof content === 'string') { if (!o.isMeta && !content.startsWith('<')) s.prompts++; return; }
    if (!Array.isArray(content)) return;
    if (!o.isMeta && content.some((x) => x.type === 'text' && !String(x.text).startsWith('<'))) s.prompts++;
    for (const c of content) {
      if (c.type !== 'tool_result') continue;
      const len = textLen(c.content);
      s.maxRes = Math.max(s.maxRes, len);
      finishRead(s, c.tool_use_id, len, c.is_error);
      if (Array.isArray(c.content)) s.imgs += c.content.filter((x) => x.type === 'image').length;
      const key = s.toolKey.get(c.tool_use_id);
      s.toolKey.delete(c.tool_use_id);
      if (c.is_error && key) {
        s.errors++;
        const n = (s.errCount.get(key) || 0) + 1;
        s.errCount.set(key, n);
        if (n > s.worstErr.n) s.worstErr = { n, key };
      }
    }
  }
}

// agy/Antigravity: mỗi bước SQLite đã giải mã (xem agy.js), tên công cụ đổi sang kiểu Claude.
function eatAgy(s, st) {
  if (st.type === 14) { if (st.user.trim()) s.prompts++; return; }
  if (st.type === 15) {
    const u = st.usage, ctx = u.input + u.cached;
    if (ctx > 0) { if (!s.calls) s.first = ctx; s.calls++; s.ctx = ctx; s.peak = Math.max(s.peak, ctx); s.total += ctx + u.output; }
    for (const call of st.calls) {
      const c = agy.asClaude(call);
      if (c.name === 'Agent') s.sub++;
      if (BROWSER_RE.test(c.name) || /browser/i.test(call.name)) s.browser++;
      // agy đổi read_file -> Read (file_path = Path, offset = StartLine); thiếu Path thì trackRead bỏ qua.
      if (c.name === 'Read') trackRead(s, c.id, c.input, call.args);
      if (c.name === 'Bash') trackBash(s, c.input);
      s.toolKey.set(c.id, toolKeyOf(c));
    }
    return;
  }
  if (st.type === 132) {
    s.maxRes = Math.max(s.maxRes, st.result.length);
    finishRead(s, st.call.id, st.result.length, st.error);
    const key = s.toolKey.get(st.call.id);
    s.toolKey.delete(st.call.id);
    if (st.error && key && st.result !== t('agy.cancelled')) {
      s.errors++;
      const n = (s.errCount.get(key) || 0) + 1;
      s.errCount.set(key, n);
      if (n > s.worstErr.n) s.worstErr = { n, key };
    }
  }
}

class Tracker {
  constructor(confDir) {
    this.confDir = confDir;
    this.map = new Map();          // id -> stats
    this.locks = new Map();
    this.firedFile = path.join(confDir, 'da-canh-bao.json');
    this.firedDisk = {};           // id -> { kinds: [...], at }
    try { this.firedDisk = JSON.parse(fs.readFileSync(this.firedFile, 'utf8')); } catch {}
    this.reload();
  }
  reload() { const { cfg, file } = loadConfig(this.confDir); this.cfg = cfg; this.cfgFile = file; try { this.cfgMtime = fs.statSync(file).mtimeMs; } catch { this.cfgMtime = 0; } }
  checkConfig() { try { if (fs.statSync(this.cfgFile).mtimeMs !== this.cfgMtime) this.reload(); } catch {} }

  // Đọc phần mới của file nhật ký, cập nhật số liệu, trả về các cảnh báo MỚI.
  update(id, file) {
    const prev = this.locks.get(id) || Promise.resolve();
    const run = prev.then(() => this._update(id, file)).catch((e) => { dbg('cảnh báo ' + id, e); return []; });
    this.locks.set(id, run);
    return run;
  }
  async _update(id, file) {
    let s = this.map.get(id);
    if (!s) { s = newStats(); for (const kd of this.firedDisk[id]?.kinds || []) s.fired.add(kd); this.map.set(id, s); }
    if (file.endsWith('.db')) {
      s.agy = true;
      const m = await agy.mtimeOf(file);
      if (m !== s.mtime) {
        const stale = Date.now() - m > 90 * 1000;
        let { steps, next } = agy.readSteps(file, s.pos > 0 ? s.pos - 1 : -1, { stale });
        // agy ghi số token sau khi đánh dấu bước xong → bước model cuối chưa có token thì để lần sau.
        const last = steps[steps.length - 1];
        let held = !stale && !last;  // chưa có bước xong mới (đang chạy dở): lần sau đọc lại
        if (!stale && last && last.type === 15 && !(last.usage.input + last.usage.cached)) { steps.pop(); next = last.idx - 1; held = true; }
        for (const x of steps) eatAgy(s, x);
        if (steps.length) { s.pos = next + 1; s.ver++; }
        if (!held) s.mtime = m;
      }
      return this._check(s);
    }
    const st = await fsp.stat(file);
    if (st.size < s.pos) { const fired = s.fired; s = newStats(); s.fired = fired; this.map.set(id, s); }
    if (st.size > s.pos) {
      const fh = await fsp.open(file, 'r');
      try {
        const CH = 4 * 1024 * 1024;
        while (s.pos < st.size) {
          const len = Math.min(CH, st.size - s.pos), buf = Buffer.alloc(len);
          const { bytesRead } = await fh.read(buf, 0, len, s.pos);
          if (!bytesRead) break;
          s.pos += bytesRead;
          const lines = (s.carry + buf.subarray(0, bytesRead).toString('utf8')).split('\n');
          s.carry = lines.pop();
          for (const l of lines) { if (l.trim()) { try { eat(s, JSON.parse(l)); } catch (e) { dbg('cảnh báo: dòng nhật ký', e); } } }
        }
      } finally { await fh.close(); }
      s.ver++;
    }
    return this._check(s);
  }
  _check(s) {
    const fresh = [];
    for (const r of RULES) {
      if (s.alerts.some((a) => a.kind === r.kind)) continue;
      const txt = r.test(s, this.cfg);
      if (!txt) continue;
      const text = che(txt);   // "3 lần lỗi lặp lại: Bash: curl … sk-…" → che khoá
      const a = { kind: r.kind, level: r.level, text, ts: Date.now() };
      s.alerts.push(a); s.ver++;
      if (!s.fired.has(r.kind)) fresh.push(a);
    }
    return fresh;
  }
  markFired(id, kinds) {
    const s = this.map.get(id); if (!s) return;
    for (const kd of kinds) s.fired.add(kd);
    this.firedDisk[id] = { kinds: [...s.fired], at: Date.now() };
    const old = Date.now() - 14 * 864e5;
    for (const [x, v] of Object.entries(this.firedDisk)) if (!v.at || v.at < old) delete this.firedDisk[x];
    try { fs.writeFileSync(this.firedFile, JSON.stringify(this.firedDisk)); } catch (e) { dbg('ghi da-canh-bao.json', e); }
  }
  view(id) {
    const s = this.map.get(id); if (!s) return null;
    const c = this.cfg;
    return { ver: s.ver, ctx: s.ctx, peak: s.peak, first: s.first, calls: s.calls, prompts: s.prompts, total: s.total,
      sub: s.sub, browser: s.browser, imgs: s.imgs, errors: s.errors, ctxVang: c.ctxVang, ctxDo: c.ctxDo,
      alerts: s.alerts.map(({ kind, level, text, ts }) => ({ kind, level, text, ts })) };
  }
  count(id) { return this.map.get(id)?.alerts.length || 0; }
}

// ---------- Thông báo màn hình ----------
const HAS_NOTIFY = process.platform === 'linux' && spawnSync('sh', ['-c', 'command -v notify-send'], { stdio: 'ignore' }).status === 0;
const escMarkup = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Windows: toast qua PowerShell 5.1 (có sẵn trên Windows 10/11), bấm thì mở link (protocol activation).
const escXml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function notifyWindows({ title, body, critical, openUrl }) {
  const url = escXml(openUrl || '');
  const xml = `<toast activationType="protocol" launch="${url}"${critical ? ' scenario="reminder"' : ''}><visual><binding template="ToastGeneric">` +
    `<text>${escXml(title)}</text><text>${escXml(body)}</text></binding></visual>` +
    (url ? `<actions><action content="${escXml(t('viewSession'))}" activationType="protocol" arguments="${url}"/></actions>` : '') + '</toast>';
  const ps = [
    '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
    '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null',
    '$x = New-Object Windows.Data.Xml.Dom.XmlDocument',
    "$x.LoadXml(@'\n" + xml + "\n'@)",
    '$t = New-Object Windows.UI.Notifications.ToastNotification $x',
    "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe').Show($t)",
  ].join('\n');
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { stdio: 'ignore', windowsHide: true });
  p.on('error', () => console.log(t('alertLog', title, body)));
}
function notify({ title, body, critical, icon, openUrl }) {
  if (process.platform === 'win32') return notifyWindows({ title, body, critical, openUrl });
  if (!HAS_NOTIFY) { console.log(t('alertLog', title, body)); return; }
  const a = ['-a', 'Mắt Agent', '-u', critical ? 'critical' : 'normal', `--action=mo=${t('viewSession')}`];
  if (icon) a.push('-i', icon);
  a.push(title, escMarkup(body));
  const p = spawn('notify-send', a, { stdio: ['ignore', 'pipe', 'ignore'] });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.on('close', () => { if (out.trim() === 'mo' && openUrl) spawn('xdg-open', [openUrl], { stdio: 'ignore', detached: true }).unref(); });
  p.on('error', () => {});
}

// Vòng theo dõi nền: mọi phiên ghi trong 30 phút gần đây.
function startWatcher({ tracker, listSessions, urlFor, icon }) {
  const ACTIVE_MS = 90 * 1000, WATCH_MS = 30 * 60 * 1000;
  let first = true, busy = false;
  async function tick() {
    if (busy) return; busy = true;
    try {
      tracker.checkConfig();
      const now = Date.now();
      for (const s of await listSessions()) {
        if (now - s.mtime > WATCH_MS) continue;
        const fresh = await tracker.update(s.id, s.file);
        if (!fresh.length) continue;
        const kinds = fresh.map((a) => a.kind);
        // Lần quét đầu: phiên đã dừng thì chỉ ghi nhận, không bắn thông báo cũ.
        if ((first && now - s.mtime > ACTIVE_MS) || !tracker.cfg.bat) { tracker.markFired(s.id, kinds); continue; }
        tracker.markFired(s.id, kinds);
        notify({
          title: `⚠ ${s.project} · ${(s.title || s.id.slice(0, 8)).slice(0, 50)}`,
          body: fresh.map((a) => '• ' + a.text).join('\n'),
          critical: fresh.some((a) => a.level === 'do'),
          icon, openUrl: urlFor(s.id),
        });
      }
    } catch (e) { console.error(t('watchErr'), e.message); }
    first = false; busy = false;
  }
  tick();
  return setInterval(tick, 5000);
}

module.exports = { Tracker, startWatcher, notify, DEFAULTS };
