# Báo lỗi bảo mật

Mắt Agent đọc nhật ký agent trên máy bạn: trong đó có thể có mã nguồn, đường dẫn, khoá bí mật. Lỗi bảo mật vì vậy được ưu tiên sửa trước mọi thứ khác.

**Đừng mở Issue công khai cho lỗi bảo mật.** Báo riêng qua
[GitHub → Security → Report a vulnerability](https://github.com/thanhpd123/mat-agent/security/advisories/new).
Ghi: bản Mắt Agent (`mat-agent --help`), hệ điều hành, cách tái hiện, ảnh hưởng (ai đọc được gì).

- Phản hồi trong khoảng 7 ngày. Sửa xong sẽ ra bản mới và ghi công bạn trong CHANGELOG (nếu bạn muốn).
- Chỉ bản mới nhất được sửa lỗi.

## Phạm vi
Đáng báo, ví dụ:
- Đọc được nhật ký/mã truy cập mà không có mã (vượt kiểm tra mã, DNS rebinding, đọc file ngoài thư mục giao diện).
- Chạy được lệnh trên máy qua trạm hoặc qua nội dung nhật ký (XSS trên giao diện…).
- Tiện ích Chrome gửi nội dung chat ra ngoài máy.

Không tính là lỗi (đã ghi rõ trong README):
- `--lan` dùng http không mã hoá: ai cùng WiFi nghe lén được.
- Ai có link chứa mã truy cập đều xem được (đổi mã: `mat-agent doi-ma`).
- Che khoá bí mật chỉ là che theo mẫu, có thể sót dạng lạ.

## Kết nối ra ngoài
Trạm chỉ có 1 kết nối ra ngoài: hỏi `api.github.com` có bản mới (tối đa 1 lần/ngày, không gửi dữ liệu gì của máy). Tắt: `--khong-kiem-ban-moi`.
Tiện ích Chrome không kết nối ra ngoài; nút "Báo đọc sai" chỉ mở trang GitHub để bạn tự xem và gửi.
