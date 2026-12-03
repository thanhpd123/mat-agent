# Mắt Agent

Xem agent (Claude Code, Antigravity CLI `agy`) đang nghĩ gì, chạy lệnh gì, sửa file nào, trực tiếp trên máy tính và điện thoại,
và **cảnh báo khi dùng AI sai cách** (context quá dài, lặp lỗi, dùng trình duyệt quá nhiều…). Chỉ đọc nhật ký, không điều khiển agent.

**English: [README.en.md](README.en.md).** Giao diện, cảnh báo, lệnh `--help` và tiện ích Chrome có cả tiếng Việt lẫn tiếng Anh (xem mục *Ngôn ngữ* bên dưới).

<p><img src="docs/anh/man-hinh.png" alt="Giao diện Mắt Agent trên máy tính (phiên giả)" width="640"> <img src="docs/anh/dien-thoai.png" alt="Giao diện Mắt Agent trên điện thoại (phiên giả)" width="200"></p>

*Ảnh chụp từ phiên mẫu tự viết, không phải nhật ký thật.* Trang giới thiệu: https://thanhpd123.github.io/mat-agent/

## Cài bằng npm (đã có Node ≥ 18: Linux, Windows, macOS)
```
npm i -g mat-agent
mat-agent cai-dat      # chạy nền, tự bật khi mở máy, in link
```
Cập nhật: `npm i -g mat-agent@latest`. Đổi/nâng cấp Node (nvm, mise…) thì chạy lại `mat-agent cai-dat`.

## Tải về và cài (không cần cài Node)
Tải file ở trang [Releases](https://github.com/thanhpd123/mat-agent/releases/latest):

**Windows 10/11**: tải `mat-agent-…-windows-x64.zip`, giải nén, bấm đúp `mat-agent.exe`, trả lời `C` để cài chạy nền.
Trình duyệt tự mở trang Mắt Agent. Lần sau mở máy là tự chạy. Windows có thể hiện "Windows protected your PC"
vì file chưa ký số: bấm *More info → Run anyway*.

**Linux x64**:
```
tar -xzf mat-agent-*-linux-x64.tar.gz
./mat-agent/mat-agent cai-dat      # chép vào ~/.local/bin, bật systemd user, in link
```

**Arch / Omarchy** (gói pacman, chưa có trên AUR):
```
sudo pacman -U https://github.com/thanhpd123/mat-agent/releases/download/v0.5.0/mat-agent-bin-0.5.0-1-x86_64.pkg.tar.zst
mat-agent cai-dat
```

Qua trình quản lý gói (từ bản 1.0): Windows `scoop bucket add mat-agent https://github.com/thanhpd123/mat-agent` rồi `scoop install mat-agent/mat-agent`; Arch/Omarchy `yay -S mat-agent-bin`. Sau đó `mat-agent cai-dat`. Chi tiết: [dong-goi/README.md](dong-goi/README.md).

Gỡ: `mat-agent go-cai-dat` (Windows: mở cmd ở `%LOCALAPPDATA%\Programs\mat-agent`, gõ `mat-agent go-cai-dat`).

## Dùng
- Mở: Linux tìm **Mắt Agent** trong menu ứng dụng (hoặc gõ `mat-agent mo`); Windows bấm đúp `mat-agent.exe`. Đang chạy nền thì chỉ mở cửa sổ, chưa chạy thì chạy luôn.
- Mặc định chế độ **gọn**: chỉ hiện bạn hỏi gì, agent làm các bước gì (bằng chữ), trả lời gì. Bỏ tick "gọn" ở nút *lọc* để xem đầy đủ lệnh, kết quả.
- Xem trên điện thoại cùng WiFi: `mat-agent --lan` rồi quét mã QR (dừng bản chạy nền trước). Đổi cổng: `--port 4322`.
- Mọi lệnh: `mat-agent --help`.

## Ngôn ngữ (Việt / Anh)
Chuỗi giao diện web, câu cảnh báo, `--help` và thông báo của lệnh có tiếng Việt và tiếng Anh. Tên lệnh, cờ (`cai-dat`, `--khong-canh-bao`…), đường dẫn cấu hình và định dạng API không đổi.
- **Trạm và lệnh (Node)**: ưu tiên `--lang vi|en` > biến `MAT_AGENT_LANG` > `LC_ALL` > `LC_MESSAGES` > `LANG` (biến đầu tiên có giá trị, bỏ qua `C`/`POSIX`). Bắt đầu bằng `vi` thì tiếng Việt, ngôn ngữ khác thì tiếng Anh. Không biến nào có giá trị: Windows theo ngôn ngữ hệ thống, nơi khác dùng tiếng Việt.
  Máy đặt `LANG=en_US.UTF-8` mà muốn giữ tiếng Việt: chạy `mat-agent --lang vi`, hoặc đặt `MAT_AGENT_LANG=vi` (với bản chạy nền: `systemctl --user edit mat-agent`, thêm `[Service]` + `Environment=MAT_AGENT_LANG=vi`).
- **Giao diện web**: theo ngôn ngữ trình duyệt (`navigator.language`); nếu trạm được ép bằng `--lang` hoặc `MAT_AGENT_LANG` thì web theo trạm.
- **Tiện ích Chrome**: theo ngôn ngữ của trình duyệt (`chrome.i18n`, thư mục `chrome/_locales/`); ngôn ngữ khác tiếng Việt dùng tiếng Anh.
- Tin nhắn `--debug` và lỗi nội bộ vẫn bằng tiếng Việt. Thêm ngôn ngữ: bảng chuỗi ở `i18n.js` (Node), `public/i18n.js` (web), `chrome/_locales/` (tiện ích); bài thử `thu/i18n.test.js` kiểm đủ khoá.

## Cảnh báo dùng AI sai cách
Trạm theo dõi mọi phiên Claude/agy ghi trong 30 phút gần đây và bắn thông báo màn hình (Linux: `notify-send`, Windows: thông báo hệ thống) khi:
context quá lớn (>150k vàng, >250k đỏ), quá nhiều lượt gọi model, lượt đầu nạp thừa (MCP/skill), cùng một lệnh/file lỗi lặp lại,
dùng trình duyệt hoặc chụp màn hình nhiều, mở quá nhiều sub-agent (sub-agent được khuyên dùng để giữ context gọn, nên chỉ báo khi ≥8), kết quả công cụ quá dài, đọc lặp cùng một file nhiều lần hoặc đọc nguyên file lớn, lệnh xoá/chạy script liều (`rm -rf`, `curl`/`wget | sh`, `diff | head` trước khi xoá), tổng token phiên quá cao.
Mỗi loại chỉ báo 1 lần mỗi phiên. Bấm **Xem phiên** trên thông báo để mở đúng phiên đó.
Mỗi cảnh báo kèm lệnh nên làm (`/clear`, `/compact`, `/context`, `/mcp`…), lấy từ tài liệu chính thức của Anthropic, OpenAI, Google: xem [docs/dung-ai-dung-cach.md](docs/dung-ai-dung-cach.md).

- Ngưỡng: `~/.config/mat-agent/canh-bao.json` (tự tạo lần đầu, sửa xong trạm tự đọc lại). `"bat": false` để tắt thông báo; `"khongGoiYHaModel": true` để bỏ gợi ý hạ model/`/effort` ở luật `tongToken`.
- Trên giao diện: dòng sức khoẻ dưới thanh chọn phiên (context, lượt, token, số cảnh báo; bấm để xem chi tiết).
- Thử thông báo: `mat-agent --thu-thong-bao`. Chạy mà không cảnh báo: `mat-agent --khong-canh-bao`.

## Tiện ích Chrome cho chat web (thử nghiệm)
Thư mục [`chrome/`](chrome/): cảnh báo khi chat trên **claude.ai, chatgpt.com, gemini.google.com**. Không cần trạm chạy.
- Cài: **[Mắt Agent trên Chrome Web Store](https://chromewebstore.google.com/detail/eiipbgdmffmmekipmkadlohidbhclijn)** → **Thêm vào Chrome**.
- Cài từ mã nguồn (bản mới nhất, chưa lên Store): mở `chrome://extensions` → bật **Chế độ nhà phát triển** → **Tải tiện ích đã giải nén** → chọn thư mục `chrome/`.
- Góc phải trang chat có nút nhỏ `👁 ≈45k · 23 hỏi`. Bấm nút xem chi tiết + lời khuyên.
- Cảnh báo: hội thoại dài (>40k token vàng, >100k đỏ, ước lượng), >30 lượt hỏi, ≥5 tệp/ảnh, ô nhập dán quá dài (chỉ hiện trên trang).
  Thông báo màn hình mỗi loại 1 lần/hội thoại; hội thoại cũ đã dài sẵn khi mở thì chỉ đổi màu, không thông báo.
- **Gợi ý khi chat** (từ 0.3.0, chỉ điền vào ô nhập, không bao giờ tự gửi):
  - Gõ `/` trong ô chat (trên Claude gõ `//`, vì Claude đã có menu `/` riêng) → menu câu lệnh mẫu: `/tomtat`, `/ngangon`, `/tungbuoc`, `/phanbien`, `/test`, `/giaithich`, `/dich`, `/goiy` (gõ tên tiếng Anh cũng được). ↑↓ chọn, Enter điền, Esc đóng. Thêm lệnh riêng ở Tuỳ chọn.
  - Đang gõ thì nhắc: dán log quá dài, câu quá cụt ("sửa đi"), nhiều câu hỏi trong 1 tin, chat đã dài mà sang chuyện khác.
  - **Gợi ý câu hỏi tiếp thông minh** (0.4.0): Tuỳ chọn → **Chép câu dặn**, dán 1 lần vào cài đặt của trang (Claude: Settings → Profile; ChatGPT: Personalization → Custom instructions; Gemini: Thông tin đã lưu), hoặc gõ `/goiy` đầu 1 chat (Gemini hay bỏ qua Thông tin đã lưu). AI sẽ viết thêm dòng `» … | … | …` gồm 3 câu hỏi tiếp sát cả cuộc trò chuyện; tiện ích ẩn dòng đó và hiện câu đầu thành **chữ mờ trong ô nhập**, nhấn **Tab** để nhận (đổi sang hàng chip ở Tuỳ chọn). Tiện ích không gọi AI nào, chỉ đọc dòng AI của trang đã viết. App điện thoại vẫn thấy dòng `»`, nút Copy của trang cũng chép cả dòng.
  - Chưa dặn AI: vẫn gợi ý theo luật dựa trên câu trả lời (có code: "Viết test"; có các bước: "Làm bước 1 trước"…). AI đang hỏi lại bạn thì không chen gợi ý.
  - Sau `/tomtat`: nút **Mở chat mới với bản tóm tắt** mở chat mới và dán sẵn bản tóm tắt.
- Ngưỡng / tắt: bấm biểu tượng tiện ích.
- Chỉ đọc chữ đang hiện trên trang, **trong máy**, không gửi đi đâu. Số token là ước lượng (≈ 4 ký tự/token, chữ có dấu tính gấp đôi), không phải số thật.
- Trang đổi giao diện thì nút (và biểu tượng tiện ích) hiện `?`. Số đếm sai: bấm **Báo đọc sai** trong bảng chi tiết, mở Issue soạn sẵn (chỉ số đếm + selector, không kèm nội dung chat). Sửa: selector trong `chrome/sites.js` (mọi selector nằm ở đó).

## Bảo mật
- Mặc định chỉ máy này xem được. `--lan` mới mở cho mạng nội bộ. `--lan` là **http (không mã hoá)**: mã truy cập và nhật ký đi qua WiFi dạng chữ thường, chỉ dùng ở WiFi nhà / mạng tin cậy.
- Mọi dữ liệu đều cần mã truy cập (lưu ở `~/.config/mat-agent/token`, Windows: `%APPDATA%\mat-agent\token`).
  Lộ link: `mat-agent doi-ma` tạo mã mới, link cũ hết hiệu lực ngay (không cần khởi động lại trạm).
- Chuỗi giống khoá bí mật (`sk-…`, `ghp_…`, `AKIA…`, JWT, `Bearer …`, khoá riêng SSH) được che thành `sk-•••` trên giao diện và thông báo. File nhật ký không bị sửa. Tắt: `--khong-che`.
- Trạm chỉ nhận yêu cầu gửi tới đúng tên/IP của máy (chống DNS rebinding), trang có CSP chặn script lạ.
- Lỗi đọc nhật ký mặc định bỏ qua im lặng; chạy `mat-agent --debug` để in ra terminal.
- **Kết nối ra ngoài duy nhất**: trạm hỏi `api.github.com` có bản mới, tối đa 1 lần/ngày, không gửi dữ liệu gì của máy; có bản mới thì giao diện hiện dải "Có bản mới". Tắt: `--khong-kiem-ban-moi`.
- Báo lỗi bảo mật: xem [SECURITY.md](SECURITY.md) (báo riêng, đừng mở Issue công khai). Các bản và thay đổi: [CHANGELOG.md](CHANGELOG.md).

## Chạy từ mã nguồn
Cần Node.js 18+ (đóng gói cần Node 25.5+).
- Chạy: `node server.js` (Linux có thể symlink `~/.local/bin/mat-agent` → `server.js`; Windows: `mat-agent.cmd`). Cài nền: `node server.js cai-dat`.
- Bài thử: `npm test` (không cần cài gì; bài thử tiện ích Chrome cần Chromium/Chrome, không có thì bỏ qua). Mẫu nhật ký trong `thu/mau/` là tự viết tay, không phải nhật ký thật.
- Đóng gói 1 file: `node build.js` (chạy trên Linux, cần `tar`, `zip`) → `dist/` có bản Linux + Windows, tiện ích Chrome (.zip) và `SHA256SUMS.txt`. Đẩy tag `vX.Y.Z` (khớp `package.json` và `VERSION` trong `server.js`) thì GitHub Actions tự build và tạo Release nháp.
  Script tự tải Node chính thức cùng phiên bản từ nodejs.org và so SHA256.

## Giới hạn
- Đọc Claude Code (`~/.claude/projects`) và Antigravity CLI `agy` (`~/.gemini/antigravity-cli/conversations`, file SQLite; cần Node ≥ 22.5, bản 1 file đã có sẵn). Phần lớn suy nghĩ của Claude không được lưu vào nhật ký nên không xem được; chế độ gọn bỏ qua phần đó. agy lưu tóm tắt suy nghĩ nên xem được.
- Claude Code và agy không công bố định dạng nhật ký (agy: protobuf trong SQLite); số trường được dò từ nhật ký thật (Claude Code 2.x, agy 1.5.20). Khi phần lớn nhật ký không đọc được, giao diện hiện **"có thể đã đổi định dạng nhật ký"** thay vì trống: cập nhật Mắt Agent hoặc báo ở Issues. Phiên sub-agent của agy và Gemini CLI (`gemini`) chưa đọc.
- Thông báo Windows chưa được thử nhiều; báo lỗi ở Issues giúp mình.
- Qua WiFi (http) điện thoại chỉ "Thêm vào màn hình chính" được, chưa cài được như PWA đầy đủ (cần https, ví dụ Tailscale).
