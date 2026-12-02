# Nộp tiện ích lên Chrome Web Store (bản 0.4.0)

- **File nộp:** `dist/mat-agent-chrome-0.4.0.zip` (gộp luôn 0.3.0, chưa từng nộp) — tạo bằng:
  `cd chrome && zip -q -r -9 ../dist/mat-agent-chrome-<bản>.zip . -x 'thu/*'` (`<bản>` = `version` trong `chrome/manifest.json`).
- **Ảnh:** `cua-hang/anh/` (tiếng Việt) và `cua-hang/anh/en/` (tiếng Anh) — chụp lại: `node cua-hang/chup.js` (hoặc `node cua-hang/chup.js 4 5 6 vi`).
- **Tên + mô tả ngắn:** lấy từ `chrome/_locales/{en,vi}/messages.json` qua `manifest.json` (`default_locale: "en"`, mô tả ngắn ≤ 132 ký tự).
- **Quyền:** giữ nguyên như 0.2.1 (`storage`, `notifications`, 4 host chat web), **không thêm quyền mới**.

---

## Store listing

**Danh mục:** Developer Tools · **Ngôn ngữ mặc định:** English (`default_locale: "en"`), thêm bản dịch **Tiếng Việt** trong mục Store listing.

### Bản tiếng Anh (English — mặc định)

- **Tên (từ `_locales/en/messages.json`):** `Mắt Agent — web chat`
- **Mô tả ngắn (115/132 ký tự, từ `_locales/en/messages.json`):**
  `Slash commands, follow-up suggestions and long-chat warnings for Claude, ChatGPT, Gemini. Runs locally, sends no data.`
- **Từ khoá tiếng Anh nên có tự nhiên trong mô tả** *(Chrome Web Store không có ô Keywords riêng, chỉ lập chỉ mục theo tên + mô tả)*:
  `AI chat slash commands`, `prompt templates`, `follow-up suggestions`, `prompt tips`, `Claude`, `ChatGPT`, `Gemini`, `token counter`, `context length warning`, `long conversation`, `summarize and start new chat`, `local`, `open source`, `no data collection`.

**Mô tả chi tiết — English** (chép nguyên khối):

```
Mắt Agent helps you get better answers and save usage quota on claude.ai, ChatGPT, and Gemini — with slash-command prompt templates, live prompt tips, follow-up suggestions, and long-chat warnings. Everything runs locally in your browser.

NEW IN 0.4.0 — SMART FOLLOW-UP SUGGESTIONS:
• The chat's own AI suggests what to ask next: paste one instruction (copy it from Options) into Claude/ChatGPT/Gemini settings, or type /suggest in a chat. The AI then ends each reply with a short "» … | … | …" line of 3 follow-ups that fit the whole conversation; if it just asked you something, they are your possible answers.
• Mắt Agent hides that line and shows the first suggestion as ghost text right inside the input box, like a code editor. Press Tab to accept, keep typing to dismiss. Prefer chips? Switch in Options.
• Without the instruction, rule-based ideas still appear. Mắt Agent itself calls no AI and sends nothing: it only reads the line the chat AI already wrote on the page.

CHAT SUGGESTIONS (ONLY FILLS THE INPUT BOX, NEVER AUTO-SENDS):
• Slash commands (/ or //): Type / on ChatGPT/Gemini — or // on claude.ai (which already has its own / menu) — to open a menu of prompt templates: /summary, /short, /steps, /critique, /test, /explain, /translate, /suggest (↑↓ to select, Enter/Tab to fill, Esc to close). Add up to 30 custom commands or change the trigger key in Options.
• Live prompt tips while typing: Gentle, dismissible tips right above the input box when you paste a huge log (>150 lines or >2k tokens), write a too-vague prompt ("fix it"), cram multiple unnumbered questions into one message, or switch topics in an already long chat. Each tip shows at most once per conversation.
• Rule-based follow-up ideas (when no smart suggestions): When the AI finishes replying, rule-based follow-ups appear based on the reply's structure (code block → "Write tests", "Explain each part"; numbered steps → "Do step 1 first", "Riskiest step?"; table → "Export table as CSV"; long answer → "3 key points"; long chat → "Summarize & new chat"). Press Tab in the empty input box to fill one in. Computed by rules — no external AI or API calls. No suggestion is shown while the AI is asking you a question.
• Summarize & continue in a new chat: After /summary, click "Open new chat with this summary" to open a fresh chat on the same site with the summary pre-filled in the input box.

LONG-CHAT & QUOTA WARNINGS:
Every time you send a new message, the AI re-reads the entire conversation from the start. Longer chats burn quota faster, respond slower, and lose track of earlier decisions. Mắt Agent warns you when:
• A conversation grows too long (yellow and red token thresholds, estimated).
• Too many prompts accumulate in one chat.
• Too many files or images remain attached and re-read on every turn.
• Your input box contains an over-long paste right before you send.

HOW IT WORKS:
• A compact badge at the right edge of the chat page shows estimated length, prompt count, and file count. Click it for details and tips.
• Desktop notifications trigger once per warning type per conversation. Opening an already long older chat only changes the badge colour without nagging you.
• Toggle any suggestion feature or adjust every threshold in Options.

PRIVACY & SAFETY:
• Only fills the input box — never sends a message on your behalf.
• Runs 100% locally in your browser using deterministic rules. No external AI, no servers, no account, no ads, no tracking, no chat data sent anywhere.
• No new permissions (still only storage, notifications, and the supported chat pages).
• Token counts are estimates (≈ 4 characters/token, accented characters counted double), not official provider numbers.

Advice is based on official help documentation from Anthropic, OpenAI, and Google.

Free and open source: https://github.com/thanhpd123/mat-agent
Mắt Agent also has a local desktop companion for watching Claude Code and Antigravity CLI sessions: https://thanhpd123.github.io/mat-agent/
```

---

### Bản tiếng Việt (Vietnamese)

- **Tên (từ `_locales/vi/messages.json`):** `Mắt Agent — chat web`
- **Mô tả ngắn (123/132 ký tự, từ `_locales/vi/messages.json`):**
  `Lệnh /, gợi ý câu hỏi tiếp, cảnh báo chat AI quá dài trên Claude, ChatGPT, Gemini. Chạy trong máy, không gửi dữ liệu đi.`

**Mô tả chi tiết — Tiếng Việt** (chép nguyên khối):

```
Mắt Agent giúp bạn hỏi AI rõ ràng hơn và tiết kiệm lượt dùng trên claude.ai, ChatGPT, Gemini — gồm menu lệnh /, nhắc cách hỏi khi gõ, gợi ý câu hỏi tiếp và cảnh báo hội thoại quá dài. Mọi thứ chạy ngay trong trình duyệt, không gửi dữ liệu đi đâu.

MỚI Ở BẢN 0.4.0 — GỢI Ý CÂU HỎI TIẾP THÔNG MINH:
• Chính AI bạn đang chat gợi ý nên hỏi gì tiếp: dán 1 câu dặn (chép ở trang Tuỳ chọn) vào cài đặt của Claude/ChatGPT/Gemini, hoặc gõ /goiy trong chat. AI sẽ viết thêm 1 dòng ngắn "» … | … | …" gồm 3 câu hỏi tiếp sát cả cuộc trò chuyện; nếu AI vừa hỏi lại bạn thì đó là các cách bạn có thể trả lời.
• Mắt Agent ẩn dòng đó và hiện câu đầu thành chữ mờ ngay trong ô nhập (giống trình soạn code). Nhấn Tab để nhận, gõ chữ khác là biến mất. Thích dạng nút thì đổi trong Tuỳ chọn.
• Chưa dặn AI thì vẫn có gợi ý theo luật. Bản thân Mắt Agent không gọi AI nào và không gửi gì đi: chỉ đọc dòng mà AI của trang đã viết sẵn trên trang.

GỢI Ý KHI CHAT (CHỈ ĐIỀN VÀO Ô NHẬP, KHÔNG BAO GIỜ TỰ GỬI):
• Menu lệnh /: Gõ / trên ChatGPT/Gemini — hoặc // trên claude.ai (do Claude đã có menu / riêng) — để mở bảng câu lệnh mẫu: /tomtat, /ngangon, /tungbuoc, /phanbien, /test, /giaithich, /dich, /goiy (gõ tên tiếng Anh cũng khớp; ↑↓ chọn, Enter/Tab điền vào ô, Esc đóng). Tự thêm tối đa 30 lệnh riêng hoặc đổi phím mở menu trong trang Tuỳ chọn.
• Nhắc cách hỏi ngay khi gõ: Thanh nhỏ trên ô nhập (bấm ✕ để ẩn, mỗi loại tối đa 1 lần/hội thoại) khi bạn dán log quá dài (>150 dòng hoặc >2k token), viết câu quá cụt ("sửa đi", "vẫn lỗi"), dồn nhiều câu hỏi chưa đánh số trong 1 tin, hoặc đổi chủ đề khi chat đã dài.
• Gợi ý theo luật (khi chưa có gợi ý thông minh): Khi AI trả lời xong, gợi ý bám theo cấu trúc câu trả lời (có code → "Viết test", "Giải thích từng phần"; có danh sách bước → "Làm bước 1 trước", "Bước nào rủi ro nhất?"; có bảng → "Xuất bảng ra CSV"; trả lời dài → "Tóm lại 3 ý chính"; hội thoại dài → "Tóm tắt & mở chat mới"). Nhấn Tab trong ô nhập trống để điền. Tính bằng luật trong máy, không gọi AI ngoài. AI đang hỏi lại bạn thì không chen gợi ý.
• Tóm tắt & mở chat mới: Sau khi dùng /tomtat, bấm "Mở chat mới với bản tóm tắt" để mở hội thoại mới trên cùng trang và điền sẵn bản tóm tắt vào ô nhập.

CẢNH BÁO HỘI THOẠI DÀI VÀ TỐN LƯỢT DÙNG:
Mỗi lần bạn gửi tin mới, AI đọc lại toàn bộ cuộc trò chuyện từ đầu. Hội thoại càng dài thì càng tốn lượt dùng, trả lời chậm hơn và dễ quên/lẫn các ý đã chốt ở đầu. Mắt Agent nhắc khi:
• Hội thoại quá dài (mức vàng và đỏ), kèm hướng dẫn tóm tắt sang chat mới.
• Quá nhiều lượt hỏi trong một chat: mỗi việc nên một chat riêng.
• Quá nhiều tệp, ảnh đính kèm nằm lại và bị đọc lại ở mỗi tin.
• Ô nhập đang chứa đoạn dán quá dài ngay trước khi bạn bấm gửi.

CÁCH DÙNG:
• Nút nhỏ ở góc phải trang chat hiện độ dài ước lượng, số lượt hỏi, số tệp. Bấm vào để xem chi tiết và lời khuyên.
• Thông báo màn hình mỗi loại chỉ 1 lần cho mỗi hội thoại. Hội thoại cũ đã dài sẵn khi mở thì chỉ đổi màu nút, không làm phiền.
• Bật/tắt từng tính năng gợi ý, chỉnh mọi ngưỡng hoặc tắt thông báo trong trang Tuỳ chọn.

QUYỀN RIÊNG TƯ VÀ AN TOÀN:
• Chỉ điền chữ vào ô nhập — không bao giờ tự bấm gửi thay bạn.
• Mọi tính năng (đếm độ dài, lệnh /, nhắc khi gõ, gợi ý câu hỏi tiếp) đều chạy ngay trong trình duyệt, không gọi AI ngoài, không gửi nội dung chat đi đâu, không cần tài khoản, không quảng cáo, không theo dõi.
• Không thêm quyền mới so với bản trước (chỉ dùng storage, notifications và 3 trang chat được hỗ trợ).
• Số token là ước lượng (khoảng 4 ký tự một token, chữ có dấu tính gấp đôi), không phải số liệu chính thức của các trang.

Lời khuyên dựa trên trang trợ giúp chính thức của Anthropic, OpenAI và Google.

Miễn phí, mã nguồn mở: https://github.com/thanhpd123/mat-agent
Mắt Agent còn có bản cho máy tính, xem agent Claude Code / Antigravity CLI đang làm gì: https://thanhpd123.github.io/mat-agent/
```

---

### Hình ảnh & liên kết Store

- **Biểu tượng cửa hàng (128×128):** `bieu-tuong-128.png` (hình 96×96 + lề trong suốt 16px theo hướng dẫn của Google)
- **Ảnh chụp màn hình (1280×800)** *(Chrome Web Store cho tối đa **5 ảnh** mỗi ngôn ngữ; tiếng Việt lấy ở `cua-hang/anh/`, tiếng Anh lấy ở `cua-hang/anh/en/`, chọn 5 trong 6 ảnh dưới)*:
  1. `anh-4-1280x800.png` — Menu lệnh `/` (tính năng mới 0.3.0)
  2. `anh-5-1280x800.png` — Thanh nhắc cách hỏi ngay khi gõ (tính năng mới 0.3.0)
  3. `anh-6-1280x800.png` — Gợi ý câu hỏi tiếp thông minh, chữ mờ trong ô nhập (tính năng mới 0.4.0)
  4. `anh-1-1280x800.png` — Cảnh báo hội thoại dài (mức đỏ) + bảng chi tiết
  5. `anh-2-1280x800.png` — Cảnh báo dán log dài + nhiều tệp đính kèm *(hoặc thay bằng `anh-3-1280x800.png` trang Tuỳ chọn)*
- **Ô quảng cáo nhỏ (440×280):** `o-quang-cao-440x280.png` (VI) · `en/o-quang-cao-440x280.png` (EN)
- **Trang chủ:** https://thanhpd123.github.io/mat-agent/ · **Trang hỗ trợ:** https://github.com/thanhpd123/mat-agent/issues

---

## Privacy practices

*(Cập nhật cho 0.4.0 (đọc thêm dòng » do AI của trang viết; không gọi AI, không thêm quyền); giữ nguyên cam kết không thu thập dữ liệu, không thêm quyền. Nên dán bản tiếng Anh vào bảng xét duyệt để reviewer đọc nhanh.)*

- **Single purpose:**
  - EN: `Help users write clearer prompts and save usage quota on claude.ai, ChatGPT, and Gemini by warning when chats get too long and offering local rule-based slash commands, prompt tips, and follow-up suggestions.`
  - VI (tham khảo): `Giúp người dùng hỏi AI rõ hơn và tiết kiệm lượt dùng trên claude.ai, ChatGPT, Gemini bằng cảnh báo hội thoại dài và gợi ý chạy trong máy (lệnh /, nhắc khi gõ, chip câu hỏi tiếp).`
- **storage:**
  - EN: `Stores user-configured warning thresholds and suggestion toggles (chrome.storage.sync), user-defined custom slash commands and already-shown warning keys without chat content (chrome.storage.local), and briefly passes a summary to a new chat tab when the user clicks "Open new chat with this summary" (the new chat tab reads it once and deletes it; anything older than 2 minutes is discarded unused).`
  - VI (tham khảo): `Lưu ngưỡng cảnh báo và bật/tắt gợi ý (storage.sync), lệnh riêng do người dùng tự thêm và danh sách cảnh báo đã hiện không kèm nội dung chat (storage.local), và giữ tạm bản tóm tắt khi người dùng bấm "Mở chat mới với bản tóm tắt" (trang chat mới đọc 1 lần rồi xoá; cũ hơn 2 phút thì xoá, không dùng).`
- **notifications:**
  - EN: `Show desktop notifications when a conversation crosses a configured warning threshold.`
  - VI (tham khảo): `Hiện thông báo khi cuộc chat vượt ngưỡng cảnh báo.`
- **Host permission** (`claude.ai`, `chatgpt.com`, `chat.openai.com`, `gemini.google.com`):
  - EN: `Read visible text on the supported chat pages locally to estimate conversation length, prompt/file counts, show slash commands, typing tips and follow-up suggestions (rule-based, or read from a "»" line the chat's own AI wrote at the user's request, which is then hidden). Accepting a suggestion only fills the input box and never auto-sends. No data leaves the browser.`
  - VI (tham khảo): `Đọc chữ đang hiện trên trang chat ngay trong trình duyệt để ước lượng độ dài, số lượt hỏi/tệp và hiện menu lệnh /, nhắc khi gõ, chip câu hỏi tiếp. Chỉ điền vào ô nhập, không tự gửi, không gửi dữ liệu đi.`
- **Remote code:** `No, I am not using remote code.`
- **Data usage:** không tick loại dữ liệu nào (tiện ích không thu thập và không gửi bất kỳ dữ liệu nào ra khỏi máy). Tick đủ 3 ô cam kết.
- **Privacy policy URL:** https://thanhpd123.github.io/mat-agent/quyen-rieng-tu.html *(cập nhật 02/12/2026 cho 0.4.0: dòng », trạng thái đã thấy dòng »)*.

## Distribution
Public · All regions.

## Ghi chú
- Ảnh dùng trang chat giả, giao diện trung tính (`cua-hang/chat.html`), không chứa thông tin cá nhân; nút, bảng, menu lệnh `/`, thanh nhắc và chip là tiện ích thật chạy trên trang đó.
- Bản mới: kiểm tra `version` trong `chrome/manifest.json` (hiện `0.4.0`), zip lại vào `dist/mat-agent-chrome-0.4.0.zip`, vào **Package → Upload new package**, cập nhật mô tả EN/VI + Privacy practices + ảnh, rồi gửi xét duyệt.
