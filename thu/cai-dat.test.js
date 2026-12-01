// Bài thử cai-dat: cài bằng trình quản lý gói thì chạy thẳng file của gói (không chép sang ~/.local/bin, %LOCALAPPDATA%).
'use strict';
process.env.MAT_AGENT_LANG = 'vi';   // các bài thử kiểm chuỗi tiếng Việt, không phụ thuộc LANG của máy (chạy cả trạm con)
const test = require('node:test');
const assert = require('node:assert/strict');
const { packaged } = require('../cai-dat');

test('nhận ra file cài bằng AUR/pacman, Scoop, winget; file tải tay thì không', () => {
  assert.equal(packaged('/usr/bin/mat-agent'), '/usr/bin/mat-agent');
  assert.equal(packaged('/opt/mat-agent/mat-agent'), '/opt/mat-agent/mat-agent');
  assert.equal(packaged('C:\\Users\\Nguyễn A\\scoop\\apps\\mat-agent\\0.4.0\\mat-agent.exe'), 'C:\\Users\\Nguyễn A\\scoop\\apps\\mat-agent\\current\\mat-agent.exe');
  assert.equal(packaged('C:\\Users\\A\\scoop\\apps\\mat-agent\\current\\mat-agent.exe'), 'C:\\Users\\A\\scoop\\apps\\mat-agent\\current\\mat-agent.exe');
  const wg = 'C:\\Users\\A\\AppData\\Local\\Microsoft\\WinGet\\Packages\\thanhpd123.MatAgent_Microsoft.Winget.Source_8wekyb3d8bbwe\\mat-agent\\mat-agent.exe';
  assert.equal(packaged(wg), wg);
  assert.equal(packaged('/home/a/.local/bin/mat-agent'), null);
  assert.equal(packaged('/home/a/Tải xuống/mat-agent/mat-agent'), null);
  assert.equal(packaged('C:\\Users\\A\\Downloads\\mat-agent\\mat-agent.exe'), null);
});
