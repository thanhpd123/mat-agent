// Mắt Agent — cài/gỡ chạy nền, tự bật khi đăng nhập.
// Linux: chép vào ~/.local/bin + systemd user. Windows: chép vào %LOCALAPPDATA%\Programs\mat-agent + khoá Run (HKCU).
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');

const WIN = process.platform === 'win32';
const HOME = os.homedir();
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const APPS = path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local', 'share'), 'applications');
const DESKTOP = path.join(APPS, 'mat-agent.desktop');
const UNIT = path.join(process.env.XDG_CONFIG_HOME || path.join(HOME, '.config'), 'systemd', 'user', 'mat-agent.service');

function installDir() {
  return WIN ? path.join(process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local'), 'Programs', 'mat-agent') : path.join(HOME, '.local', 'bin');
}
function installedExe() { return path.join(installDir(), WIN ? 'mat-agent.exe' : 'mat-agent'); }
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true });
const samePath = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

// Dừng bản đang chạy nền (đọc PID trạm ghi lúc khởi động), để chép đè được file trên Windows.
function stopRunning(confDir) {
  try {
    const pid = Number(fs.readFileSync(path.join(confDir, 'pid'), 'utf8'));
    if (pid && pid !== process.pid) { process.kill(pid); return true; }
  } catch {}
  return false;
}

// Lệnh chạy trạm: bản 1 file thì chỉ cần file đó; bản mã nguồn thì node + server.js.
// Cài bằng trình quản lý gói (AUR/pacman, Scoop, winget): chạy thẳng file của gói, không chép ra chỗ khác,
// để cập nhật gói là trạm dùng bản mới. Scoop: dùng thư mục `current` (không phải thư mục theo phiên bản).
function packaged(exe) {
  if (/^\/(usr|opt)\//.test(exe)) return exe;
  if (/\\WinGet\\Packages\\/i.test(exe)) return exe;
  if (/\\scoop\\apps\\mat-agent\\/i.test(exe)) return exe.replace(/(\\scoop\\apps\\mat-agent\\)[^\\]+\\/i, '$1current\\');
  return null;
}

function command(isSea, scriptPath) {
  if (!isSea) return { exe: process.execPath, args: [scriptPath] };
  const goi = packaged(process.execPath);
  if (goi) return { exe: goi, args: [] };
  const dest = installedExe();
  if (!samePath(process.execPath, dest)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const tmp = dest + '.moi';
    fs.copyFileSync(process.execPath, tmp);
    fs.chmodSync(tmp, 0o755);
    fs.renameSync(tmp, dest);
    console.log(`  Đã chép vào ${dest}`);
  }
  return { exe: dest, args: [] };
}

function installLinux(cmd) {
  const q = (s) => `"${String(s).replace(/(["\\$`])/g, '\\$1')}"`;
  const graphical = run('systemctl', ['--user', 'is-active', 'graphical-session.target']).stdout?.trim() === 'active';
  const target = graphical ? 'graphical-session.target' : 'default.target';
  const unit = `[Unit]
Description=Mắt Agent — xem agent làm gì và cảnh báo dùng AI sai cách
After=${target}
${graphical ? 'PartOf=graphical-session.target\n' : ''}
[Service]
ExecStart=${[cmd.exe, ...cmd.args].map(q).join(' ')}
Restart=on-failure
RestartSec=5

[Install]
WantedBy=${target}
`;
  fs.mkdirSync(path.dirname(UNIT), { recursive: true });
  fs.writeFileSync(UNIT, unit);
  if (run('systemctl', ['--user', 'daemon-reload']).status !== 0) {
    console.log(`  Không gọi được systemctl. Đã ghi ${UNIT}, tự bật bằng: systemctl --user enable --now mat-agent`);
    return false;
  }
  run('systemctl', ['--user', 'enable', 'mat-agent']);
  const r = run('systemctl', ['--user', 'restart', 'mat-agent']);
  if (r.status !== 0) { console.log('  Bật dịch vụ lỗi: ' + (r.stderr || '').trim()); return false; }
  console.log(`  Đã bật chạy nền: ${UNIT} (${target})`);
  return true;
}

// Lối tắt trong menu ứng dụng: bấm là mở cửa sổ (lệnh "mo").
function desktopEntry(cmd, icon) {
  const q = (s) => `"${String(s).replace(/(["\\$`])/g, '\\$1')}"`;
  const entry = `[Desktop Entry]
Version=1.0
Type=Application
Name=Mắt Agent
Comment=Xem agent nghĩ gì, làm gì; cảnh báo dùng AI sai cách
Exec=${[cmd.exe, ...cmd.args, 'mo'].map(q).join(' ')}
${icon ? `Icon=${icon}\n` : ''}Terminal=false
Categories=Development;Utility;
StartupNotify=true
`;
  try { fs.mkdirSync(APPS, { recursive: true }); fs.writeFileSync(DESKTOP, entry); console.log(`  Đã thêm "Mắt Agent" vào menu ứng dụng`); } catch {}
}

function psQuote(s) { return `'${String(s).replace(/'/g, "''")}'`; }
function winLaunch(cmd) {
  // Chạy ẩn cửa sổ qua PowerShell; giá trị không chứa dấu " để reg.exe khỏi lỗi trích dẫn.
  const args = [...cmd.args, '--nen'];
  return `powershell.exe -NoProfile -WindowStyle Hidden -Command Start-Process -WindowStyle Hidden -FilePath ${psQuote(cmd.exe)} -ArgumentList ${args.map(psQuote).join(',')}`;
}
function installWindows(cmd) {
  const value = winLaunch(cmd);
  const r = run('reg', ['add', RUN_KEY, '/v', 'MatAgent', '/t', 'REG_SZ', '/d', value, '/f']);
  if (r.status !== 0) { console.log('  Ghi khoá tự chạy lỗi: ' + (r.stderr || r.stdout || '').trim()); return false; }
  // Bật ngay bằng Node, không qua PowerShell: PowerShell tách rời (detached, không có console)
  // không bật được trạm trên CI Windows, còn chạy đúng lệnh đó có console thì lên (run 46396660114).
  // Khoá Run vẫn dùng PowerShell vì lúc đăng nhập Windows tự cấp console rồi ẩn đi.
  spawn(cmd.exe, [...cmd.args, '--nen'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  console.log('  Đã bật chạy nền và tự bật khi đăng nhập Windows.');
  return true;
}

function install({ isSea, scriptPath, confDir, port, token, icon }) {
  console.log('\n  Cài Mắt Agent chạy nền…');
  if (WIN) stopRunning(confDir);
  let cmd;
  try { cmd = command(isSea, scriptPath); }
  catch (e) { console.log(`  Không chép được file: ${e.message}\n  Nếu Mắt Agent đang chạy, tắt nó rồi thử lại.`); return 1; }
  const ok = WIN ? installWindows(cmd) : installLinux(cmd);
  if (!ok) return 1;
  if (!WIN) desktopEntry(cmd, icon);
  const url = `http://localhost:${port}/?t=${token}`;
  console.log(`\n  Mở trên máy này: ${url}`);
  if (WIN) spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  console.log('  Gỡ: mat-agent go-cai-dat\n');
  return 0;
}

function uninstall({ confDir }) {
  console.log('\n  Gỡ chạy nền Mắt Agent…');
  if (WIN) {
    run('reg', ['delete', RUN_KEY, '/v', 'MatAgent', '/f']);
    stopRunning(confDir);
  } else {
    run('systemctl', ['--user', 'disable', '--now', 'mat-agent']);
    try { fs.unlinkSync(UNIT); run('systemctl', ['--user', 'daemon-reload']); } catch {}
    try { fs.unlinkSync(DESKTOP); } catch {}
  }
  const dest = installedExe();
  let st; try { st = fs.lstatSync(dest); } catch {}
  if (st && st.isFile() && !st.isSymbolicLink()) {
    if (WIN && samePath(process.execPath, dest)) console.log(`  Xoá tay file đang chạy: ${dest}`);
    else {
      // Windows: tiến trình vừa bị tắt có thể còn giữ file vài trăm ms → thử lại tới ~5 giây.
      let err;
      for (let i = 0; i < (WIN ? 25 : 1); i++) {
        try { fs.unlinkSync(dest); err = null; break; }
        catch (e) { err = e; if (e.code !== 'EBUSY' && e.code !== 'EPERM') break; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); }
      }
      console.log(err ? `  Chưa xoá được ${dest}: ${err.message}` : `  Đã xoá ${dest}`);
    }
  }
  console.log(`  Đã tắt tự chạy. Cấu hình và mã truy cập vẫn ở ${confDir} (xoá thư mục đó nếu muốn sạch hẳn).\n`);
  return 0;
}

module.exports = { install, uninstall, installedExe, packaged };
