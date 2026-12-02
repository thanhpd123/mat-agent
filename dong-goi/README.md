# Gói cài (AUR, Scoop, winget)

Sau mỗi bản **chính thức** (Release đã công khai, không phải nháp):

```
gh release download vX.Y.Z -p SHA256SUMS.txt -D /tmp/ma
node dong-goi/cap-nhat.js /tmp/ma/SHA256SUMS.txt          # ghi PKGBUILD, bucket/, winget/X.Y.Z/
(cd dong-goi/aur && makepkg --printsrcinfo > .SRCINFO && makepkg -f)   # build thử, không cài
git add dong-goi bucket && git commit -m "Gói cài X.Y.Z" && git push
```

## Scoop (Windows) — không cần đăng ký gì
Repo này là 1 bucket (thư mục `bucket/`). Người dùng:
```
scoop bucket add mat-agent https://github.com/thanhpd123/mat-agent
scoop install mat-agent/mat-agent
mat-agent cai-dat
```
`scoop update` tự theo bản mới (manifest có `checkver` + `autoupdate`). Gỡ: `scoop uninstall mat-agent` (tự chạy `go-cai-dat`).

## npm (Linux, Windows, macOS) — tài khoản npm `duythanh2k3` (2FA)
Gói chỉ gồm mã nguồn (`files` trong `package.json`), chạy bằng Node ≥ 18 của người dùng. Sau mỗi bản chính thức:
```
npm pack --dry-run          # xem đúng file sẽ đưa lên (không có thu/, docs/, cua-hang/)
npm publish --access public # chạy trong terminal thật (cần xác nhận 2FA trên trình duyệt); công khai, quá 72 giờ không gỡ được
```
npm giữ bản ở dạng chờ (`0.0.0-stage`) khoảng 2 phút rồi mới thành `latest`.
Người dùng: `npm i -g mat-agent` rồi `mat-agent cai-dat`. Dịch vụ chạy bằng đường dẫn Node lúc cài (`process.execPath`):
đổi/nâng cấp Node (nvm, mise…) thì chạy lại `mat-agent cai-dat`.

## Gói Arch đính vào Release (khi chưa có AUR)
```
(cd dong-goi/aur && makepkg -f)    # ra mat-agent-bin-X.Y.Z-1-x86_64.pkg.tar.zst
gh release upload vX.Y.Z dong-goi/aur/mat-agent-bin-X.Y.Z-1-x86_64.pkg.tar.zst
```
Người dùng: `sudo pacman -U https://github.com/thanhpd123/mat-agent/releases/download/vX.Y.Z/mat-agent-bin-X.Y.Z-1-x86_64.pkg.tar.zst`
rồi `mat-agent cai-dat`. Không tự cập nhật như AUR: có bản mới thì chạy lại lệnh với link mới.
Link ghi cứng trong `README.md` + `docs/index.html`: bản mới nhớ sửa cả hai.

## AUR (Arch, Omarchy) — cần tài khoản AUR
1. Tạo tài khoản ở https://aur.archlinux.org, thêm khoá SSH công khai vào hồ sơ.
2. Lần đầu: `git clone ssh://aur@aur.archlinux.org/mat-agent-bin.git` (repo trống), chép `PKGBUILD` + `.SRCINFO` vào, commit, `git push`.
3. Bản sau: chép 2 file mới, `pkgrel=1`, commit, push.

Người dùng: `yay -S mat-agent-bin` rồi `mat-agent cai-dat`. File chạy ở `/usr/bin/mat-agent`; `cai-dat` dùng thẳng file đó (không chép), nên `yay -Syu` là trạm chạy bản mới sau lần khởi động lại.
`options=('!strip')` là bắt buộc: strip làm hỏng phần giao diện gắn trong file 1 file (Node SEA).

## winget (Windows) — gửi PR vào microsoft/winget-pkgs
Chỉ gửi bản chính thức (`1.0.0`…), không gửi rc. Cách nhanh: trên máy Windows `wingetcreate submit dong-goi/winget/X.Y.Z`
(cần token GitHub); hoặc fork `microsoft/winget-pkgs`, chép 3 file vào `manifests/t/thanhpd123/MatAgent/X.Y.Z/`, mở PR.
Kiểm trước: `winget validate dong-goi/winget/X.Y.Z` (Windows). Bot của winget-pkgs sẽ tải file, quét virus, thử cài.

## SmartScreen
File `.exe` chưa ký số (chứng chỉ ký mã ~200 USD/năm, chưa mua), nên lần đầu Windows hiện *"Windows protected your PC"*:
bấm **More info → Run anyway**. Qua Scoop/winget thì thường không hiện. Danh tiếng SmartScreen tăng dần theo số người tải.
