#!/usr/bin/env node
// Sinh gói cài cho 1 bản đã phát hành: AUR (mat-agent-bin), Scoop (bucket/), winget (dong-goi/winget/<bản>/).
// Mã SHA256 lấy từ SHA256SUMS.txt của CHÍNH Release trên GitHub (không lấy dist/ máy mình, vì CI build lại).
//   gh release download v0.4.0 -p SHA256SUMS.txt -D /tmp/x && node dong-goi/cap-nhat.js /tmp/x/SHA256SUMS.txt
// Phiên bản lấy từ package.json. Gửi lên AUR / winget-pkgs: xem dong-goi/README.md.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const VER = require('../package.json').version;
const REPO = 'https://github.com/thanhpd123/mat-agent';
const MO_TA = 'Xem agent Claude Code / Antigravity CLI đang làm gì (máy tính + điện thoại) và cảnh báo khi dùng AI sai cách';
const MO_TA_EN = 'Local dashboard that streams what your Claude Code / Antigravity CLI agent is doing, with token-waste warnings';

const sumsFile = process.argv[2];
if (!sumsFile) { console.error('Cần đường dẫn SHA256SUMS.txt của Release (xem đầu file)'); process.exit(1); }
const sums = Object.fromEntries(fs.readFileSync(sumsFile, 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/).reverse()));
const LINUX = `mat-agent-${VER}-linux-x64.tar.gz`, WIN = `mat-agent-${VER}-windows-x64.zip`;
for (const f of [LINUX, WIN]) if (!/^[0-9a-f]{64}$/.test(sums[f] || '')) { console.error(`SHA256SUMS thiếu ${f} (bản ${VER} trong package.json có khớp Release không?)`); process.exit(1); }
const url = (f) => `${REPO}/releases/download/v${VER}/${f}`;
const write = (rel, s) => { const p = path.join(ROOT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); console.log('  ghi ' + rel); };

// ---- AUR: pkgver không được có '-' → 0.4.0-rc1 thành 0.4.0rc1 (pacman vẫn xếp rc trước bản chính thức).
write('dong-goi/aur/PKGBUILD', `# Maintainer: thanhpd123 <https://github.com/thanhpd123>
pkgname=mat-agent-bin
_ver=${VER}
pkgver=${VER.replace(/-/g, '')}
pkgrel=1
pkgdesc='${MO_TA_EN}'
arch=('x86_64')
url='${REPO}'
license=('MIT')
provides=('mat-agent')
conflicts=('mat-agent')
optdepends=('libnotify: thông báo màn hình' 'qrencode: mã QR khi chạy --lan')
# File 1 file (Node SEA): strip làm hỏng phần giao diện gắn trong file
options=('!strip' '!debug')
source=("\${url}/releases/download/v\${_ver}/mat-agent-\${_ver}-linux-x64.tar.gz"
        "LICENSE-\${_ver}::https://raw.githubusercontent.com/thanhpd123/mat-agent/v\${_ver}/LICENSE")
sha256sums=('${sums[LINUX]}'
            'SKIP')

package() {
  install -Dm755 mat-agent/mat-agent "\${pkgdir}/usr/bin/mat-agent"
  install -Dm644 "LICENSE-\${_ver}" "\${pkgdir}/usr/share/licenses/\${pkgname}/LICENSE"
}
`);

// ---- Scoop: repo này là 1 bucket (thư mục bucket/). autoupdate để `scoop` tự theo bản mới.
write('bucket/mat-agent.json', JSON.stringify({
  version: VER,
  description: MO_TA,
  homepage: REPO,
  license: 'MIT',
  architecture: { '64bit': { url: url(WIN), hash: sums[WIN], extract_dir: 'mat-agent' } },
  bin: 'mat-agent.exe',
  shortcuts: [['mat-agent.exe', 'Mắt Agent', 'mo']],
  pre_uninstall: ['& "$dir\\mat-agent.exe" go-cai-dat | Out-Null'],
  notes: 'Chạy nền + tự bật khi đăng nhập: mat-agent cai-dat. Mở: mat-agent mo',
  checkver: { github: REPO },
  autoupdate: { architecture: { '64bit': {
    url: `${REPO}/releases/download/v$version/mat-agent-$version-windows-x64.zip`,
    hash: { url: '$baseurl/SHA256SUMS.txt' },
  } } },
}, null, 2) + '\n');

// ---- winget: zip chứa 1 file chạy (portable). Gửi PR vào microsoft/winget-pkgs (chỉ bản chính thức, không rc).
const ID = 'thanhpd123.MatAgent', MV = '1.9.0';
const head = (type) => `# yaml-language-server: $schema=https://aka.ms/winget-manifest.${type}.${MV}.schema.json\nPackageIdentifier: ${ID}\nPackageVersion: ${VER}\n`;
const W = `dong-goi/winget/${VER}`;
write(`${W}/${ID}.yaml`, `${head('version')}DefaultLocale: vi-VN\nManifestType: version\nManifestVersion: ${MV}\n`);
write(`${W}/${ID}.installer.yaml`, `${head('installer')}InstallerType: zip
NestedInstallerType: portable
NestedInstallerFiles:
  - RelativeFilePath: mat-agent\\mat-agent.exe
    PortableCommandAlias: mat-agent
Installers:
  - Architecture: x64
    InstallerUrl: ${url(WIN)}
    InstallerSha256: ${sums[WIN].toUpperCase()}
ManifestType: installer
ManifestVersion: ${MV}
`);
write(`${W}/${ID}.locale.vi-VN.yaml`, `${head('defaultLocale')}PackageLocale: vi-VN
Publisher: thanhpd123
PublisherUrl: https://github.com/thanhpd123
PackageName: Mắt Agent
PackageUrl: ${REPO}
License: MIT
LicenseUrl: ${REPO}/blob/v${VER}/LICENSE
ShortDescription: ${MO_TA}
Tags: [claude-code, ai, agent, dashboard]
ReleaseNotesUrl: ${REPO}/releases/tag/v${VER}
ManifestType: defaultLocale
ManifestVersion: ${MV}
`);
console.log(`\n  Xong bản ${VER}. Xem dong-goi/README.md để gửi lên AUR / winget; Scoop: commit bucket/ là đủ.`);
