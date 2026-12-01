# Nộp tiện ích lên Chrome Web Store

File nộp: `cd chrome && zip -q -r -9 ../dist/mat-agent-chrome-<bản>.zip . -x 'thu/*'` (bản = `version` trong `chrome/manifest.json`).
Ảnh: `cua-hang/anh/` (chụp lại: `node cua-hang/chup.js`). Tên + mô tả ngắn lấy từ `manifest.json` (mô tả ≤ 132 ký tự).

## Store listing

**Danh mục:** Developer Tools · **Ngôn ngữ:** Tiếng Việt

**Mô tả chi tiết** (chép nguyên khối):

```
Mỗi lần bạn gửi tin mới, AI đọc lại toàn bộ cuộc trò chuyện từ đầu. Hội thoại càng dài thì càng tốn lượt dùng, trả lời chậm hơn và dễ quên hoặc lẫn các ý đã chốt ở đầu. Mắt Agent nhắc bạn đúng lúc đó.

Dùng trên: claude.ai, ChatGPT, Gemini.

Nhắc khi:
• Hội thoại quá dài (mức vàng và đỏ), kèm cách xử lý: nhờ AI tóm tắt, mở chat mới, dán bản tóm tắt.
• Quá nhiều lượt hỏi trong một chat: mỗi việc nên một chat riêng.
• Quá nhiều tệp, ảnh đính kèm: chúng nằm lại và được đọc lại ở mỗi tin.
• Ô nhập đang chứa đoạn dán quá dài (cả file log, cả tài liệu), ngay trước khi bạn bấm gửi.

Cách dùng:
• Nút nhỏ ở góc phải trang chat hiện độ dài ước lượng, số lượt hỏi, số tệp. Bấm vào để xem chi tiết và lời khuyên.
• Thông báo màn hình, mỗi loại chỉ 1 lần cho mỗi hội thoại. Hội thoại cũ đã dài sẵn khi mở thì chỉ đổi màu nút, không làm phiền.
• Tự chỉnh mọi ngưỡng hoặc tắt thông báo trong trang tuỳ chọn.

Quyền riêng tư:
• Chỉ đếm chữ đang hiện trên trang, ngay trong trình duyệt của bạn.
• Không gửi nội dung chat đi đâu, không cần tài khoản, không quảng cáo, không theo dõi.
• Số token là ước lượng (khoảng 4 ký tự một token, chữ có dấu tính gấp đôi), không phải số liệu chính thức của các trang.

Lời khuyên dựa trên trang trợ giúp chính thức của Anthropic, OpenAI và Google.

Miễn phí, mã nguồn mở: https://github.com/thanhpd123/mat-agent
Mắt Agent còn có bản cho máy tính, xem agent Claude Code / Antigravity CLI đang làm gì: https://thanhpd123.github.io/mat-agent/
```

**Biểu tượng cửa hàng (128×128):** `bieu-tuong-128.png` (hình 96×96 + lề trong suốt 16px theo hướng dẫn của Google)
**Ảnh chụp màn hình (1280×800):** `anh-1-1280x800.png`, `anh-2-1280x800.png`, `anh-3-1280x800.png` (theo thứ tự này)
**Ô quảng cáo nhỏ (440×280):** `o-quang-cao-440x280.png`
**Trang chủ:** https://thanhpd123.github.io/mat-agent/ · **Trang hỗ trợ:** https://github.com/thanhpd123/mat-agent/issues

## Privacy practices

- **Single purpose:** `Cảnh báo người dùng khi cuộc chat với AI trên claude.ai, ChatGPT, Gemini quá dài, có nhiều tệp hoặc dán quá dài, để tiết kiệm lượt dùng.`
- **storage:** `Lưu ngưỡng cảnh báo người dùng tự chỉnh trong trang tuỳ chọn.`
- **notifications:** `Hiện thông báo khi cuộc chat vượt ngưỡng cảnh báo.`
- **Host permission** (claude.ai, chatgpt.com, chat.openai.com, gemini.google.com): `Đếm độ dài hội thoại, số lượt hỏi, số tệp ngay trên trang chat để cảnh báo. Chỉ đếm trong trình duyệt, không gửi đi.`
- **Remote code:** No, I am not using remote code.
- **Data usage:** không tick loại dữ liệu nào (tiện ích không thu thập: không gửi gì ra khỏi máy). Tick đủ 3 ô cam kết.
- **Privacy policy URL:** https://thanhpd123.github.io/mat-agent/quyen-rieng-tu.html

## Distribution
Public · All regions.

## Ghi chú
- Ảnh dùng trang chat giả, giao diện trung tính (`cua-hang/chat.html`); nút + bảng là tiện ích thật chạy trên trang đó.
- Bản mới: tăng `version` trong `chrome/manifest.json`, zip lại, **Package → Upload new package** rồi gửi xét duyệt.
