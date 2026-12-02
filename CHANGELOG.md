# Nhật ký thay đổi

Theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), đánh số theo [SemVer](https://semver.org/lang/vi/).
Tiện ích Chrome có số phiên bản riêng (trong `chrome/manifest.json`).

## [Chưa phát hành]
### Thêm
- Tiện ích Chrome 0.4.0 — **gợi ý thông minh**: người dùng dán 1 câu dặn (trang Tuỳ chọn có nút chép + đường dẫn tới cài đặt Claude/ChatGPT/Gemini) để AI của trang viết thêm dòng `» câu 1 | câu 2 | câu 3` cuối mỗi câu trả lời.
  Tiện ích ẩn dòng đó (mọi câu trả lời, kể cả chat cũ; không ẩn nếu nằm trong khối code) và biến 3 câu thành chip, Tab điền câu đầu. Không có dòng `»` thì vẫn gợi ý theo luật. Dòng `»` không dính vào bản tóm tắt chuyển sang chat mới. Không gửi dữ liệu đi, không thêm quyền. Tuỳ chọn: tắt gợi ý thông minh, không ẩn dòng `»`.
  Câu đầu hiện **chữ mờ ngay trong ô nhập** (như Claude Code), Tab nhận, gõ chữ khác là ẩn; hàng chip thành tuỳ chọn. Lệnh `/goiy` (`/suggest`) dặn AI ngay trong 1 chat (Gemini hay bỏ qua Thông tin đã lưu).
  Câu dặn yêu cầu gợi ý cụ thể, mỗi câu một vai trò (bước tiếp / đào sâu / hướng khác); AI vừa hỏi lại thì 3 câu là các cách trả lời.
- Tiện ích Chrome 0.3.0 — **gợi ý khi chat** (chỉ điền vào ô nhập, không tự gửi, không dùng AI, không thêm quyền):
  menu lệnh `/` (7 lệnh mẫu song ngữ + lệnh riêng ở Tuỳ chọn), nhắc khi gõ (log dài, câu cụt, nhiều câu hỏi, đổi chủ đề khi chat đã dài),
  chip gợi ý câu hỏi tiếp theo nội dung câu trả lời (bấm hoặc nhấn Tab trong ô nhập trống để điền), nút "Mở chat mới với bản tóm tắt" sau `/tomtat`. Tuỳ chọn: bật/tắt từng phần, phím mở menu `/` hoặc `//` (Claude mặc định `//`, vì đã có menu `/` riêng).
- Tiện ích Chrome song ngữ Việt/Anh (`chrome.i18n`, `_locales/vi` + `_locales/en`).
### Đổi
- Tiện ích Chrome: tên và mô tả theo ngôn ngữ trình duyệt (`default_locale` = en); chuỗi trên trang chat, bảng chi tiết, trang tuỳ chọn, Issue "Báo đọc sai" đều có tiếng Anh.
- Tiện ích Chrome 0.2.1: rút gọn mô tả còn 128 ký tự (Chrome Web Store nhận tối đa 132). Thêm ảnh + mô tả cho cửa hàng (`cua-hang/`).
### Sửa
- Tiện ích Chrome 0.4.0 trên Gemini: nhấn Tab/chọn lệnh bị điền chữ 2 lần (Quill chèn chậm sau sự kiện dán).
- Tiện ích Chrome 0.4.0: không gợi ý theo luật khi AI đang hỏi lại người dùng (kể cả khi câu cuối không có dấu `?`).
- Tiện ích Chrome 0.4.0: nút trên trang báo "Tải lại trang (F5)" khi tiện ích vừa nạp lại/cập nhật, thay vì đứng im ở số cũ.
- Tiện ích Chrome: nút và bảng trên trang chat hiện đúng phông chữ đơn cách (trước bị phông có chân do `all:initial`).

## [0.5.0] — 2026-12-02

### Thêm
- Song ngữ Việt/Anh: giao diện web, câu cảnh báo, `--help` và thông báo của lệnh gom vào bảng chuỗi `vi`/`en`. Có `README.en.md`.
  Trạm chọn ngôn ngữ theo `--lang vi|en` > `MAT_AGENT_LANG` > `LC_ALL`/`LC_MESSAGES`/`LANG` (bắt đầu bằng `vi` → tiếng Việt, khác → tiếng Anh; không biến nào → tiếng Việt, Windows theo ngôn ngữ hệ thống); web theo trình duyệt. Tên lệnh, cờ, đường dẫn cấu hình, định dạng API không đổi.
  Chú ý: máy đặt `LANG=en_US.UTF-8` sẽ thấy tiếng Anh; muốn giữ tiếng Việt thì đặt `MAT_AGENT_LANG=vi` hoặc chạy `--lang vi`.
- Luật cảnh báo `docLai` (đọc lại cùng một file, cùng một đoạn ≥ 3 lần bằng Read; đọc lần lượt các đoạn khác nhau không tính) và `docTo` (Read đọc nguyên file lớn không có `offset`/`limit`, ngưỡng chỉnh trong `canh-bao.json`), hỗ trợ cả Claude Code và agy.
- Luật cảnh báo `xoaLieu`: phát hiện lệnh Bash `rm -rf`, `curl`/`wget … | sh`/`| bash`, hoặc `diff … | head` ngay trước lệnh xoá (`rm`/`trash`) trong cùng phiên.
- Tuỳ chọn `khongGoiYHaModel: true` trong `canh-bao.json` để luật `tongToken` bỏ gợi ý hạ model / `/effort` (mặc định `false`, giữ như cũ).
### Đổi
- Tài liệu `docs/dung-ai-dung-cach.md`: bổ sung 3 dòng vào bảng nguồn lời khuyên cho `docLai`/`docTo`, `xoaLieu` và `khongGoiYHaModel`.
### Sửa
- Trạm: trình duyệt ngắt luồng sự kiện ngay khi vừa mở thì không còn để lại vòng lặp đọc chạy mãi (tốn CPU).
- Che khoá bí mật thêm các dạng: Stripe `sk_live_`, `npm_`, `hf_`, `glpat-`, `sbp_`, `vcp_`, dòng `.env` kiểu `*_TOKEN=`/`*_PASSWORD=`/`*_SECRET=`, `aws_secret_access_key`, URL có `user:mật-khẩu@`, `?api_key=` trong URL.
- `cai-dat`/`go-cai-dat`: chỉ tắt tiến trình trong file pid khi đúng là Mắt Agent (tránh tắt nhầm app khác dùng lại số pid). Trạm xoá file pid khi thoát.
- Ký tự có dấu bị cắt giữa 2 lần đọc nhật ký không còn hiện thành ký tự lỗi; WebFetch thiếu URL không làm hỏng luồng.
- Bài thử: `npm test` chỉ chạy `thu/` + `chrome/thu/`; bài thử trạm chờ trạm thoát hẳn rồi mới xoá thư mục tạm (CI Windows lúc được lúc không).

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

[Chưa phát hành]: https://github.com/thanhpd123/mat-agent/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/thanhpd123/mat-agent/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/thanhpd123/mat-agent/compare/v0.2.1...v0.4.0
[0.2.1]: https://github.com/thanhpd123/mat-agent/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/thanhpd123/mat-agent/releases/tag/v0.2.0
