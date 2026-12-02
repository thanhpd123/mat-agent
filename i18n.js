// Mắt Agent — bảng chuỗi song ngữ Việt/Anh cho phía Node (trạm, cảnh báo, lệnh, cài đặt, nhật ký).
// Giao diện web có bảng riêng ở public/i18n.js, tiện ích Chrome dùng chrome/_locales/.
//
// Chọn ngôn ngữ (ưu tiên từ trên xuống):
//   1. cờ `--lang vi|en`          2. biến MAT_AGENT_LANG
//   3. LC_ALL, LC_MESSAGES, LANG: biến đầu tiên có giá trị (bỏ qua C/POSIX); bắt đầu bằng "vi" → tiếng Việt, còn lại → tiếng Anh
//   4. Windows (thường không có LANG): ngôn ngữ hệ thống    5. không biết gì → tiếng Việt
// Tên lệnh, cờ, đường dẫn cấu hình, định dạng API luôn giữ nguyên (cai-dat, --khong-canh-bao, canh-bao.json…).
'use strict';
const os = require('os');

const ISSUES = 'https://github.com/thanhpd123/mat-agent/issues';

const toLang = (v) => (/^vi/i.test(String(v).trim()) ? 'vi' : 'en');
const unset = (v) => { v = String(v || '').trim(); return !v || /^(c|posix)(\.|$)/i.test(v); };

// Trả { lang, forced }. forced = người dùng ép bằng cờ/biến (khi đó giao diện web cũng theo).
function detect(env = process.env, argv = process.argv, platform = process.platform) {
  let v;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lang') { v = argv[i + 1]; break; }
    if (argv[i].startsWith('--lang=')) { v = argv[i].slice(7); break; }
  }
  if (v && v !== 'auto') return { lang: toLang(v), forced: true };
  v = env.MAT_AGENT_LANG;
  if (v && v !== 'auto') return { lang: toLang(v), forced: true };
  for (const name of ['LC_ALL', 'LC_MESSAGES', 'LANG']) if (!unset(env[name])) return { lang: toLang(env[name]), forced: false };
  if (platform === 'win32') { try { return { lang: toLang(Intl.DateTimeFormat().resolvedOptions().locale), forced: false }; } catch {} }
  return { lang: 'vi', forced: false };
}

let cur = detect();
const lang = () => cur.lang;
const forced = () => (cur.forced ? cur.lang : null);
function setLang(l) { cur = { lang: toLang(l), forced: true }; }

// Giá trị là chuỗi hoặc hàm (tham số) → chuỗi. Hai bảng phải đủ khoá như nhau (có bài thử).
const TABLES = {
  vi: {
    // --- trạm (server.js) ---
    'err.host': 'Host không hợp lệ',
    'err.url': 'URL sai',
    'err.notFound': 'không có',
    'err.token': 'Sai mã truy cập',
    'err.id': 'id không hợp lệ',
    'err.noSession': 'Không thấy phiên',
    'err.agyRead': (m) => `Không đọc được phiên agy: ${m}`,
    'err.logRead': (m) => `Không đọc được nhật ký: ${m}`,
    'help': (o) => `
  Mắt Agent ${o.version} — xem agent (Claude Code, agy) nghĩ gì, làm gì; cảnh báo dùng AI sai cách

  mat-agent                 chạy trạm, mở http://localhost:${o.port}
  mat-agent mo              mở cửa sổ Mắt Agent (chưa chạy thì chạy luôn)
  mat-agent --lan           cho điện thoại cùng WiFi xem (in mã QR)
  mat-agent cai-dat         cài chạy nền, tự bật khi đăng nhập (install)
  mat-agent go-cai-dat      gỡ chạy nền (uninstall)
  mat-agent doi-ma          tạo mã truy cập mới (link cũ hết hiệu lực ngay)
  mat-agent --thu-thong-bao gửi 1 thông báo thử
  Tuỳ chọn: --port 4322, --khong-canh-bao, --khong-che (hiện cả chuỗi giống khoá bí mật),
            --khong-kiem-ban-moi (không hỏi GitHub có bản mới — kết nối ra ngoài duy nhất, 1 lần/ngày),
            --debug (in lỗi đọc nhật ký ra terminal),
            --lang vi|en (ép ngôn ngữ; hoặc biến MAT_AGENT_LANG; mặc định theo LANG)
  Ngưỡng cảnh báo: ${o.thresholds}
`,
    'unknownCmd': (c) => `  Không hiểu lệnh "${c}".`,
    'doiMa': (url) => `\n  Đã tạo mã truy cập mới. Link cũ (máy tính, điện thoại) hết hiệu lực.\n  Mở lại: ${url}\n`,
    'test.title': '⚠ Mắt Agent · thông báo thử',
    'test.body': '• Context 260k token. Đây chỉ là thử.\n• Bấm "Xem phiên" để mở Mắt Agent.',
    'win.askInstall': '\n  Mắt Agent: cài chạy nền và tự bật khi mở máy? [C/k] ',
    'running': (url) => `  Mắt Agent đang chạy, đã mở cửa sổ. (Link: ${url})`,
    'busy1': (port, url) => `\n  Cổng ${port} đang bận. Có thể Mắt Agent đang chạy nền rồi, mở thử:\n  ${url}\n`,
    'busy2': (win) => `  Muốn chạy kiểu khác (vd --lan): ${win ? 'mat-agent go-cai-dat' : 'systemctl --user stop mat-agent'}, hoặc thêm --port 4322\n`,
    'start': (ver, dir, agy) => `\n  Mắt Agent ${ver}  ·  đọc nhật ký: ${dir}${agy ? ' + agy (~/.gemini/antigravity-cli)' : ''}\n`,
    'localUrl': (url) => `  Trên máy này:  ${url}`,
    'newVersion': (v, url) => `  Có bản mới ${v}: ${url}`,
    'watchOn': (file) => `  Cảnh báo dùng AI sai cách: bật (ngưỡng ở ${file}; tắt: --khong-canh-bao)`,
    'hintLan': '\n  Muốn xem trên điện thoại (cùng WiFi): chạy lại với --lan\n',
    'phoneUrl': (url) => `  Điện thoại:    ${url}`,
    'scanQr': '\n  Quét mã này bằng điện thoại:\n',
    'lanWarn1': '  ⚠ Kết nối là http (không mã hoá): mã truy cập và nhật ký đi qua WiFi dạng chữ thường.',
    'lanWarn2': '    Chỉ dùng ở WiFi nhà / mạng tin cậy, không dùng WiFi quán, trường, công ty.',
    'lanWarn3': '  Ai có mã truy cập trong link đều xem được nhật ký. Đừng gửi link cho người khác. Lộ mã: mat-agent doi-ma\n',

    // --- cảnh báo dùng AI sai cách (canh-bao.js) ---
    'cfgNote': 'Ngưỡng cảnh báo của Mắt Agent. Sửa số rồi lưu, trạm tự đọc lại trong vài giây. "bat": false để tắt thông báo màn hình.',
    'cfgBad': (m) => `  canh-bao.json lỗi (${m}), dùng ngưỡng mặc định`,
    'rule.ctxDo': (o) => `Context ${o.ctx} token, mỗi lượt đọc lại hết. Ghi "bước tiếp theo" ra file rồi /clear (miễn phí). /compact lúc này cũng là 1 lượt rất lớn.`,
    'rule.ctxVang': (o) => `Context ${o.ctx} token. Đổi việc thì /clear; còn việc cũ thì /compact <trọng tâm cần giữ>. /context xem cái gì chiếm chỗ.`,
    'rule.luotDau': (o) => `Lượt đầu đã ${o.first} token (bình thường ~60k). /context xem phần nạp sẵn, /mcp tắt server không dùng, ${o.agy ? 'GEMINI.md' : 'CLAUDE.md'} dưới 200 dòng (quy trình dài chuyển sang skill).`,
    'rule.luotGoi': (o) => `${o.calls} lần gọi model trong phiên. Nhiều việc khác nhau thì ${o.agy ? '' : '/rename rồi '}/clear giữa các việc, cần quay lại thì /resume.`,
    'rule.tongToken': (o) => `Phiên đã xử lý ~${o.total} token. /usage xem mức dùng; ${o.giuModel ? '' : `việc thường ${o.agy ? 'chọn model nhẹ hơn (/model)' : 'dùng Sonnet'}, hạ /effort; `}tách việc ra phiên mới.`,
    'rule.loiLap': (o) => `${o.n} lần lỗi lặp lại: ${o.key}. Agent đang loay hoay: Esc để dừng; sửa 2 lần không được thì /clear và viết yêu cầu rõ hơn.`,
    'rule.trinhDuyet': (o) => `${o.n} lần dùng trình duyệt, mỗi bước thêm ảnh/trang vào context. Ưu tiên đọc code, curl, công cụ dòng lệnh.`,
    'rule.anh': (o) => `${o.n} ảnh chụp màn hình nằm lại trong context. Xong phần giao diện thì /compact hoặc /clear.`,
    'rule.subagent': (o) => `Đã mở ${o.n} sub-agent. Dùng để tra cứu là đúng (giữ context chính gọn), nhưng mỗi cái tốn token riêng: việc đơn giản ${o.agy ? 'giao cho model nhẹ' : 'đặt model: haiku'}, xin tóm tắt ngắn, xem /usage.`,
    'rule.ketQuaLon': (o) => `1 kết quả công cụ dài ${o.chars} ký tự (~${o.tokens} token). Lọc trước (grep, tail) hoặc giao sub-agent đọc rồi tóm tắt.`,
    'rule.docLai': (o) => `File ${o.file} bị Read đọc ${o.n} lần trong phiên. Dùng Grep tìm trước, chỉ đọc đoạn cần (offset/limit).`,
    'rule.docTo': (o) => `Read đọc nguyên file ${o.file} (${o.chars} ký tự, ~${o.tokens} token). Dùng Grep tìm trước, chỉ đọc đoạn cần (offset/limit).`,
    'rule.xoaLieu.rmRf': (o) => `Lệnh xoá mạnh tay (${o.cmd}). Nên đưa vào Thùng rác (gio trash / trash) thay vì rm -rf để còn hoàn tác được.`,
    'rule.xoaLieu.curlPipe': (o) => `Chạy thẳng script tải từ mạng (${o.cmd}). Nên tải về file, đọc nội dung kiểm tra trước rồi mới chạy.`,
    'rule.xoaLieu.diffHead': (o) => `Cắt kết quả diff bằng head ngay trước lệnh xoá (${o.cmd}). Xem đủ toàn bộ diff trước khi xoá kẻo sót file khác biệt.`,
    'viewSession': 'Xem phiên',
    'alertLog': (title, body) => `  [cảnh báo] ${title}: ${body}`,
    'watchErr': '  theo dõi lỗi:',

    // --- cài/gỡ chạy nền (cai-dat.js) ---
    'unitDesc': 'Mắt Agent — xem agent làm gì và cảnh báo dùng AI sai cách',
    'copied': (dest) => `  Đã chép vào ${dest}`,
    'noSystemctl': (unit) => `  Không gọi được systemctl. Đã ghi ${unit}, tự bật bằng: systemctl --user enable --now mat-agent`,
    'unitFail': (m) => `  Bật dịch vụ lỗi: ${m}`,
    'unitOn': (unit, target) => `  Đã bật chạy nền: ${unit} (${target})`,
    'desktopComment': 'Xem agent nghĩ gì, làm gì; cảnh báo dùng AI sai cách',
    'desktopAdded': '  Đã thêm "Mắt Agent" vào menu ứng dụng',
    'regFail': (m) => `  Ghi khoá tự chạy lỗi: ${m}`,
    'winOn': '  Đã bật chạy nền và tự bật khi đăng nhập Windows.',
    'installing': '\n  Cài Mắt Agent chạy nền…',
    'copyFail': (m) => `  Không chép được file: ${m}\n  Nếu Mắt Agent đang chạy, tắt nó rồi thử lại.`,
    'openHere': (url) => `\n  Mở trên máy này: ${url}`,
    'uninstallHint': '  Gỡ: mat-agent go-cai-dat\n',
    'uninstalling': '\n  Gỡ chạy nền Mắt Agent…',
    'manualDelete': (dest) => `  Xoá tay file đang chạy: ${dest}`,
    'notDeleted': (dest, m) => `  Chưa xoá được ${dest}: ${m}`,
    'deleted': (dest) => `  Đã xoá ${dest}`,
    'uninstalled': (dir) => `  Đã tắt tự chạy. Cấu hình và mã truy cập vẫn ở ${dir} (xoá thư mục đó nếu muốn sạch hẳn).\n`,

    // --- nhật ký (nhat-ky.js, agy.js) ---
    'image': '[ảnh]',
    'fromLine': (n) => `  (từ dòng ${n})`,
    'inPath': (p) => `  trong ${p}`,
    'nPlaces': (n) => `  (${n} chỗ)`,
    'writeInfo': (n) => `  (${n} dòng, file mới/ghi đè)`,
    'nTodos': (n) => `${n} việc`,
    'notice': 'Thông báo: ',
    'bgTask': 'tác vụ nền',
    'agy.cancelled': '(đã huỷ)',
    'agy.reminder': 'Nhắc hệ thống: ',
    'fmt.noMsgs': (lines) => `${lines} dòng nhưng không thấy tin nào`,
    'fmt.noShow': (msgs) => `${msgs} tin nhưng không hiện được gì`,
    'fmt.bad': (bad, lines) => `${bad}/${lines} dòng không đọc được`,
    'fmt.warn': (o) => `${o.agent}${o.ver ? ` (bản ${o.ver})` : ''} có thể đã đổi định dạng nhật ký: ${o.why}. ` +
      `Cập nhật Mắt Agent, hoặc báo lỗi ở ${ISSUES} (ghi bản ${o.agent}, không cần gửi nhật ký).`,
  },
  en: {
    'err.host': 'Invalid Host',
    'err.url': 'Bad URL',
    'err.notFound': 'not found',
    'err.token': 'Wrong access code',
    'err.id': 'invalid id',
    'err.noSession': 'Session not found',
    'err.agyRead': (m) => `Could not read the agy session: ${m}`,
    'err.logRead': (m) => `Could not read the log: ${m}`,
    'help': (o) => `
  Mắt Agent ${o.version} — watch what your agent (Claude Code, agy) is thinking and doing; warns about wasteful AI use

  mat-agent                 run the station, open http://localhost:${o.port}
  mat-agent mo              open the Mắt Agent window (starts it if it is not running) (alias: open)
  mat-agent --lan           let a phone on the same WiFi watch (prints a QR code)
  mat-agent cai-dat         install as a background service, starts at login (alias: install)
  mat-agent go-cai-dat      remove the background service (alias: uninstall)
  mat-agent doi-ma          create a new access code (old links stop working at once)
  mat-agent --thu-thong-bao send a test notification
  Options:  --port 4322, --khong-canh-bao (no warnings), --khong-che (show strings that look like secret keys),
            --khong-kiem-ban-moi (do not ask GitHub for a new release — the only outgoing connection, once a day),
            --debug (print log-reading errors to the terminal),
            --lang vi|en (force the language; or set MAT_AGENT_LANG; default follows LANG)
  Warning thresholds: ${o.thresholds}
`,
    'unknownCmd': (c) => `  Unknown command "${c}".`,
    'doiMa': (url) => `\n  Created a new access code. Old links (computer, phone) no longer work.\n  Open again: ${url}\n`,
    'test.title': '⚠ Mắt Agent · test notification',
    'test.body': '• Context 260k tokens. This is only a test.\n• Click "View session" to open Mắt Agent.',
    'win.askInstall': '\n  Mắt Agent: install as a background service and start at login? [Y/n] ',
    'running': (url) => `  Mắt Agent is already running, window opened. (Link: ${url})`,
    'busy1': (port, url) => `\n  Port ${port} is busy. Mắt Agent may already be running in the background, try:\n  ${url}\n`,
    'busy2': (win) => `  To run it another way (e.g. --lan): ${win ? 'mat-agent go-cai-dat' : 'systemctl --user stop mat-agent'}, or add --port 4322\n`,
    'start': (ver, dir, agy) => `\n  Mắt Agent ${ver}  ·  reading logs: ${dir}${agy ? ' + agy (~/.gemini/antigravity-cli)' : ''}\n`,
    'localUrl': (url) => `  On this computer:  ${url}`,
    'newVersion': (v, url) => `  New version ${v}: ${url}`,
    'watchOn': (file) => `  Wasteful-AI-use warnings: on (thresholds in ${file}; turn off: --khong-canh-bao)`,
    'hintLan': '\n  To watch on your phone (same WiFi): run again with --lan\n',
    'phoneUrl': (url) => `  Phone:             ${url}`,
    'scanQr': '\n  Scan this code with your phone:\n',
    'lanWarn1': '  ⚠ The connection is http (not encrypted): the access code and logs cross the WiFi as plain text.',
    'lanWarn2': '    Only use it on home WiFi / a network you trust, not on cafe, school or office WiFi.',
    'lanWarn3': '  Anyone with the access code in the link can read the logs. Do not share the link. If it leaks: mat-agent doi-ma\n',

    'cfgNote': 'Mắt Agent warning thresholds. Edit the numbers and save; the station reloads them within seconds. "bat": false turns off desktop notifications.',
    'cfgBad': (m) => `  canh-bao.json is broken (${m}), using default thresholds`,
    'rule.ctxDo': (o) => `Context is ${o.ctx} tokens and is re-read on every turn. Write the "next steps" to a file, then /clear (free). /compact now would itself be a very large turn.`,
    'rule.ctxVang': (o) => `Context is ${o.ctx} tokens. Switching tasks: /clear; still on the same task: /compact <what to keep>. /context shows what takes the space.`,
    'rule.luotDau': (o) => `The first turn already had ${o.first} tokens (normally ~60k). /context shows what is preloaded, /mcp turns off unused servers, keep ${o.agy ? 'GEMINI.md' : 'CLAUDE.md'} under 200 lines (move long procedures into skills).`,
    'rule.luotGoi': (o) => `${o.calls} model calls in this session. For unrelated tasks, ${o.agy ? '' : '/rename then '}/clear between them, and /resume if you need to go back.`,
    'rule.tongToken': (o) => `This session has processed ~${o.total} tokens. /usage shows your usage; ${o.giuModel ? 'split work into new sessions.' : `for routine work ${o.agy ? 'pick a lighter model (/model)' : 'use Sonnet'}, lower /effort, and split work into new sessions.`}`,
    'rule.loiLap': (o) => `${o.n} repeated failures: ${o.key}. The agent is going in circles: press Esc to stop; if two fixes fail, /clear and write a clearer request.`,
    'rule.trinhDuyet': (o) => `${o.n} browser tool calls, each step adds an image/page to the context. Prefer reading code, curl and command-line tools.`,
    'rule.anh': (o) => `${o.n} screenshots are still in the context. When the UI part is done, /compact or /clear.`,
    'rule.subagent': (o) => `${o.n} sub-agents opened. Using them for lookups is right (it keeps the main context small), but each one costs its own tokens: for simple jobs ${o.agy ? 'hand them to a light model' : 'set model: haiku'}, ask for a short summary, check /usage.`,
    'rule.ketQuaLon': (o) => `One tool result is ${o.chars} characters long (~${o.tokens} tokens). Filter first (grep, tail) or have a sub-agent read it and summarise.`,
    'rule.docLai': (o) => `File ${o.file} was read ${o.n} times with Read in this session. Grep first and read only the section you need (offset/limit).`,
    'rule.docTo': (o) => `Read loaded the whole file ${o.file} (${o.chars} characters, ~${o.tokens} tokens). Grep first and read only the section you need (offset/limit).`,
    'rule.xoaLieu.rmRf': (o) => `Destructive delete command (${o.cmd}). Prefer moving to Trash (gio trash / trash) instead of rm -rf so files can be recovered.`,
    'rule.xoaLieu.curlPipe': (o) => `Running a script piped straight from the network (${o.cmd}). Download it to a file and inspect it before running.`,
    'rule.xoaLieu.diffHead': (o) => `Diff output was truncated with head right before deleting (${o.cmd}). Review the full diff before deleting so you do not miss files.`,
    'viewSession': 'View session',
    'alertLog': (title, body) => `  [warning] ${title}: ${body}`,
    'watchErr': '  watcher error:',

    'unitDesc': 'Mắt Agent — watch what your agent does and warn about wasteful AI use',
    'copied': (dest) => `  Copied to ${dest}`,
    'noSystemctl': (unit) => `  Could not run systemctl. Wrote ${unit}, enable it with: systemctl --user enable --now mat-agent`,
    'unitFail': (m) => `  Could not start the service: ${m}`,
    'unitOn': (unit, target) => `  Background service on: ${unit} (${target})`,
    'desktopComment': 'Watch what your agent thinks and does; warns about wasteful AI use',
    'desktopAdded': '  Added "Mắt Agent" to the application menu',
    'regFail': (m) => `  Could not write the autostart key: ${m}`,
    'winOn': '  Background service started; it will also start when you sign in to Windows.',
    'installing': '\n  Installing Mắt Agent as a background service…',
    'copyFail': (m) => `  Could not copy the file: ${m}\n  If Mắt Agent is running, stop it and try again.`,
    'openHere': (url) => `\n  Open on this computer: ${url}`,
    'uninstallHint': '  Remove: mat-agent go-cai-dat\n',
    'uninstalling': '\n  Removing the Mắt Agent background service…',
    'manualDelete': (dest) => `  Delete the running file by hand: ${dest}`,
    'notDeleted': (dest, m) => `  Could not delete ${dest}: ${m}`,
    'deleted': (dest) => `  Deleted ${dest}`,
    'uninstalled': (dir) => `  Autostart is off. Settings and the access code are still in ${dir} (delete that folder to remove everything).\n`,

    'image': '[image]',
    'fromLine': (n) => `  (from line ${n})`,
    'inPath': (p) => `  in ${p}`,
    'nPlaces': (n) => `  (${n} places)`,
    'writeInfo': (n) => `  (${n} lines, new file/overwrite)`,
    'nTodos': (n) => `${n} tasks`,
    'notice': 'Notice: ',
    'bgTask': 'background task',
    'agy.cancelled': '(cancelled)',
    'agy.reminder': 'System reminder: ',
    'fmt.noMsgs': (lines) => `${lines} lines but no messages found`,
    'fmt.noShow': (msgs) => `${msgs} messages but nothing could be shown`,
    'fmt.bad': (bad, lines) => `${bad}/${lines} lines unreadable`,
    'fmt.warn': (o) => `${o.agent}${o.ver ? ` (version ${o.ver})` : ''} may have changed its log format: ${o.why}. ` +
      `Update Mắt Agent, or report it at ${ISSUES} (include the ${o.agent} version, no need to send the log).`,
  },
};

function t(key, ...a) {
  const v = TABLES[cur.lang][key];
  if (v === undefined) throw new Error('i18n: thiếu khoá ' + key);
  return typeof v === 'function' ? v(...a) : v;
}

module.exports = { t, lang, forced, setLang, detect, TABLES, ISSUES };
