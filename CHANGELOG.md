# Nhật ký thay đổi

Theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), đánh số theo [SemVer](https://semver.org/lang/vi/).
Tiện ích Chrome có số phiên bản riêng (trong `chrome/manifest.json`).

## [Chưa phát hành]
### Đổi
- Tiện ích Chrome 0.2.1: rút gọn mô tả còn 128 ký tự (Chrome Web Store nhận tối đa 132). Thêm ảnh + mô tả cho cửa hàng (`cua-hang/`).
### Sửa
- Tiện ích Chrome: nút và bảng trên trang chat hiện đúng phông chữ đơn cách (trước bị phông có chân do `all:initial`).

## [0.4.0] — 2026-12-01
Bản công khai đầu tiên có Antigravity CLI, tiện ích Chrome, bài thử tự động và CI. Gồm mọi thay đổi của 0.4.0-rc1 (bản thử, không công khai) và:
### Thêm
- Báo có bản mới: trạm hỏi GitHub Releases tối đa 1 lần/ngày, hiện dải "Có bản mới" trên giao diện. Tắt: `--khong-kiem-ban-moi`.
- Tiện ích Chrome 0.2.0: nút **Báo đọc sai** mở Issue soạn sẵn (chỉ số đếm + selector, không kèm nội dung chat).
### Đổi
- Tiện ích Chrome: bỏ số token trên biểu tượng tiện ích (dễ hiểu nhầm); biểu tượng chỉ hiện `?` khi không đọc được trang.
### Sửa
- Windows: `cai-dat` bật trạm nền thẳng bằng Node (trước đây qua PowerShell tách rời, có máy không lên trạm).

### Từ 0.4.0-rc1
#### Thêm
- Đọc phiên Antigravity CLI (`agy`): giải mã SQLite/protobuf, dùng chung giao diện và cảnh báo.
- Tiện ích Chrome cảnh báo chat web (claude.ai, ChatGPT, Gemini): độ dài ước lượng, số lượt hỏi, tệp, dán quá dài.
- Bài thử tự động (`npm test`, không thư viện ngoài) và CI GitHub Actions trên Linux, Windows, macOS; đẩy tag thì tự build + tạo Release nháp.
- Giao diện báo "có thể đã đổi định dạng nhật ký" thay vì trống khi Claude Code/agy đổi định dạng.
#### Bảo mật
- Chống DNS rebinding (chỉ nhận đúng tên/IP máy), CSP, che chuỗi giống khoá bí mật, `mat-agent doi-ma` đổi mã truy cập ngay.

## [0.2.1] — 2026-11-30
### Thêm
- Mỗi cảnh báo kèm lệnh nên làm, lấy từ tài liệu chính thức ([docs/dung-ai-dung-cach.md](docs/dung-ai-dung-cach.md)).
- Lệnh `mat-agent mo`, lối tắt trong menu ứng dụng.

## [0.2.0] — 2026-11-30
- Bản đầu: xem agent Claude Code làm gì (máy tính + điện thoại qua `--lan`), cảnh báo dùng AI sai cách, cài chạy nền Linux/Windows.

[Chưa phát hành]: https://github.com/thanhpd123/mat-agent/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/thanhpd123/mat-agent/compare/v0.2.1...v0.4.0
[0.2.1]: https://github.com/thanhpd123/mat-agent/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/thanhpd123/mat-agent/releases/tag/v0.2.0
