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
