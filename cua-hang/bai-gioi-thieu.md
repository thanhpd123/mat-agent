# Bài giới thiệu Mắt Agent (để dành đăng sau khi ra v1.0)

> Lưu ý trước khi đăng:
> - Đọc lại 1 lượt cho khớp phiên bản v1.0 thực tế (nhất là mục cài qua Scoop/AUR nếu lúc đăng đã mở, và bản Chrome Web Store 0.3.0 đã duyệt xong chưa).
> - Có thể đính kèm ảnh giao diện từ `docs/anh/man-hinh.png`, `docs/anh/dien-thoai.png` và ảnh tiện ích trong `cua-hang/anh/` (đều là dữ liệu giả, không chứa nhật ký hay thông tin cá nhân).

---

## (a) Tiếng Việt — nhóm Facebook dev VN

**Tiêu đề gợi ý:** Chia sẻ tool mã nguồn mở mình tự viết: Mắt Agent — xem Claude Code / agy đang làm gì và cảnh báo lúc đang đốt token

**Nội dung:**

Chào anh em, mình vừa hoàn thiện v1.0 cho **Mắt Agent** — một công cụ nhỏ chạy ngay trong máy để theo dõi phiên làm việc của **Claude Code** và **Antigravity CLI (`agy`)**, kèm cảnh báo khi phiên đang dùng AI tốn token không cần thiết.

Mình làm nó vì lúc chạy agent hay gặp mấy cảnh: context phình to lúc nào không hay, đầu phiên bật quá nhiều MCP/skill làm tốn token ngay từ lượt 1, hoặc agent cứ lặp lại cùng một lệnh bị lỗi mãi mà mình không để ý.

**Nó làm được gì:**
- **Xem trực tiếp agent đang làm gì** trên trình duyệt máy tính (và xem được trên điện thoại cùng WiFi bằng `mat-agent --lan` + quét QR). Mặc định chế độ gọn chỉ hiện bạn hỏi gì, các bước agent làm và kết quả; bỏ lọc gọn để xem đầy đủ lệnh/output.
- **Cảnh báo màn hình khi dùng AI lãng phí:** context quá dài (>150k vàng, >250k đỏ), quá nhiều lượt gọi model, lượt đầu nạp thừa MCP/skill, cùng một lệnh/file lỗi lặp lại, dùng trình duyệt/chụp màn hình nhiều, mở quá nhiều sub-agent (≥8), kết quả công cụ quá dài. Mỗi cảnh báo đi kèm lệnh xử lý (`/clear`, `/compact`, `/context`, `/mcp`…) tham khảo từ tài liệu chính thức của Anthropic, OpenAI và Google.
- **Chỉ đọc, chạy hoàn toàn trong máy:** không điều khiển agent, không cần tài khoản, không thư viện ngoài. Mặc định chỉ mở `localhost`, có mã truy cập riêng và tự che các chuỗi giống API key/token (`sk-…`, `ghp_…`, JWT, SSH key…) trên giao diện mà không sửa file nhật ký gốc.
- **Có thêm tiện ích Chrome** cho chat web (**claude.ai, ChatGPT, Gemini**, không cần chạy app nền): ước lượng độ dài hội thoại/số lượt hỏi/tệp đính kèm, nhắc khi dán quá dài hoặc hỏi quá cụt, có menu lệnh mẫu (`/` trên ChatGPT/Gemini, `//` trên Claude) và chip gợi ý câu hỏi tiếp theo luật (không gọi AI ngoài, chỉ điền vào ô nhập chứ không tự gửi).
- Hỗ trợ cả **tiếng Việt và tiếng Anh** (tự nhận theo ngôn ngữ máy/trình duyệt).

**Cài thử (Node ≥ 18, chạy trên Linux / Windows / macOS):**
```bash
npm i -g mat-agent
mat-agent cai-dat
```
(Không có Node thì có bản đóng gói 1 file cho Windows/Linux ở mục Releases trên GitHub.)

- Trang giới thiệu & hướng dẫn: https://thanhpd123.github.io/mat-agent/
- Mã nguồn (MIT): https://github.com/thanhpd123/mat-agent
- Tiện ích Chrome: https://chromewebstore.google.com/detail/eiipbgdmffmmekipmkadlohidbhclijn

**Giới hạn hiện tại (nói trước cho anh em đỡ bất ngờ):**
- Claude Code và `agy` không công bố định dạng file log nên có thể đổi theo bản cập nhật (khi đó giao diện sẽ báo định dạng có thể đã đổi thay vì trắng màn hình).
- Phần lớn thinking của Claude Code không được ghi vào log nên chưa xem được; `agy` có lưu tóm tắt thinking nên xem được.
- Xem trên điện thoại qua `--lan` đang chạy HTTP thường, chỉ nên dùng ở WiFi nhà/mạng tin cậy.

Anh em nào hay dùng Claude Code hoặc chat AI dài thấy chỗ nào đọc sai hay muốn thêm luật cảnh báo nào thì góp ý giúp mình ở GitHub Issues nhé.

---

## (b) Tiếng Anh — r/ClaudeAI

**Title:** I built Mắt Agent: a local, read-only dashboard + token-waste alerts for Claude Code (and a Chrome extension for claude.ai / ChatGPT / Gemini)

**Body:**

I kept running into the same avoidable token drains when using Claude Code: letting a context window silently grow past 150k–250k tokens, starting a session with too many MCP tools/skills loaded on turn 1, or not noticing when the agent looped on the same failing command.

So I built **Mắt Agent** ("Eye of the Agent" in Vietnamese) — a small, zero-dependency, local-only dashboard that reads your existing session logs and warns you before a session goes off the rails.

**What it does:**
- **Live session viewer (desktop + phone on LAN):** Watches local logs from **Claude Code** (`~/.claude/projects`) and **Antigravity CLI (`agy`)** (`~/.gemini/antigravity-cli/conversations`). Defaults to a compact view (what you asked, the steps taken, what it answered), with a toggle to inspect full commands and tool outputs. You can also run `mat-agent --lan` and scan a QR code to follow a long run from your phone on the same WiFi.
- **Actionable token-waste desktop notifications:** Alerts once per issue per session for:
  - Large context (>150k yellow, >250k red)
  - High model-call count / high total session tokens
  - Heavy first-turn preload (MCP / skills)
  - Repeated failures on the same command or file
  - Heavy browser / screenshot usage
  - Overly long tool results
  - Too many sub-agents (only warns at ≥8, since sub-agents are useful for keeping context small)
  - Each alert includes the relevant command to run (`/clear`, `/compact`, `/context`, `/mcp`, etc.) based on official Anthropic, OpenAI, and Google docs. All thresholds are editable in `~/.config/mat-agent/canh-bao.json`.
- **Read-only and local-first:** Never controls the agent or edits log files. Bound to `localhost` by default with an access token, DNS-rebinding checks, CSP headers, and automatic masking of secret-like strings (`sk-…`, `ghp_…`, `AKIA…`, JWTs, `Bearer …`, SSH private keys) in the UI and notifications. The only outgoing network call is an optional once-a-day check against `api.github.com` for new releases (disable with `--khong-kiem-ban-moi`).
- **Companion Chrome extension (works standalone, no local server needed):** For **claude.ai, ChatGPT, and Gemini**. Estimates visible conversation length/turns/attachments, warns on long chats or huge pastes, and includes local rule-based slash commands (`//` on claude.ai so it doesn't clash with Claude's own `/` menu; `/` on ChatGPT and Gemini), typing tips, and follow-up chips. It only fills the input box (never auto-sends) and sends no data anywhere.
- Bilingual UI (English / Vietnamese), MIT-licensed.

**Install (Node ≥ 18 on Linux, Windows, macOS):**
```bash
npm i -g mat-agent
mat-agent install
```
*(Single-file binaries for Windows and Linux are also available on GitHub Releases if you don't have Node installed.)*

- Landing page & docs: https://thanhpd123.github.io/mat-agent/
- GitHub repo (MIT): https://github.com/thanhpd123/mat-agent
- Chrome Web Store: https://chromewebstore.google.com/detail/eiipbgdmffmmekipmkadlohidbhclijn

**Known limitations:**
- Neither Claude Code nor `agy` publishes a stable log schema (`agy` stores protobuf inside SQLite), so upstream updates can break parsing. If most of a log becomes unreadable, the UI explicitly warns that the log format may have changed instead of failing silently.
- Most of Claude Code's thinking isn't written to its local JSONL logs, so it can't be displayed (compact mode hides empty thinking blocks).
- `--lan` serves plain HTTP over local WiFi, so only use it on a trusted network (for remote HTTPS/PWA use, put something like Tailscale in front).
- Token counts in the Chrome extension are character-based estimates (~4 chars/token, accented characters counted double), not exact tokenizer counts.

Happy to hear feedback, bug reports, or ideas for other useful session-health checks.

---

## (c) Tiếng Anh — Show HN

**Title:** `Show HN: Mat Agent – Local log viewer and token-waste alerts for Claude Code`

**Text (first comment / post body):**

I built Mắt Agent ("Eye of the Agent"), a zero-dependency local tool that tails session logs from Claude Code and Antigravity CLI (`agy`) and sends desktop alerts when a session starts wasting tokens.

Landing page: https://thanhpd123.github.io/mat-agent/
Repo (MIT): https://github.com/thanhpd123/mat-agent
Install: `npm i -g mat-agent` (single-file Node SEA binaries for Linux/Windows are also on GitHub Releases)

**Technical overview:**
- **Read-only log readers, no dependencies:** Plain Node.js (≥ 18; ≥ 22.5 for `node:sqlite` when reading `agy` logs, bundled in the Node SEA builds). It reads Claude Code's JSONL files in `~/.claude/projects` and decodes `agy`'s protobuf-in-SQLite conversation store in `~/.gemini/antigravity-cli/conversations`. It never injects into or controls the agent process.
- **Session health heuristics:** Watches sessions modified in the last 30 minutes and fires OS notifications (at most once per rule per session) for context size (>150k / >250k), high turn count, overloaded first-turn MCP/skill context, repeated errors on the same command or file, excessive browser/screenshot calls, oversized tool outputs, and ≥8 sub-agents. Each alert points to the corresponding CLI action (`/clear`, `/compact`, `/context`, `/mcp`). Thresholds live in `~/.config/mat-agent/canh-bao.json` and hot-reload.
- **Security model:** Listens on `localhost` by default (explicit `--lan` flag for local-network viewing with a QR code, documented as unencrypted HTTP for trusted LANs only). All endpoints require a local access token (`mat-agent doi-ma` rotates it without restart), Host headers are validated against DNS rebinding, pages ship with a strict CSP, and secret-like patterns (`sk-…`, `ghp_…`, `AKIA…`, JWT, `Bearer …`, SSH private keys, `.env` secret assignments) are masked before rendering or notifying without touching the underlying log files. The only outbound request is a once-per-day release check to `api.github.com` (`--khong-kiem-ban-moi` disables it).
- **Standalone Chrome extension (`chrome/`):** For claude.ai, ChatGPT, and Gemini. Runs purely locally with deterministic rules (no external API or on-device LLM): estimates conversation length, warns on long threads/pastes, and adds a Shadow DOM slash-command menu (`//` on claude.ai to avoid its native `/` menu, `/` on ChatGPT/Gemini), typing tips, and follow-up chips that only fill the input box and never auto-send.

**Current caveats:**
- Log formats for both Claude Code and `agy` are undocumented and reverse-engineered from real logs; the UI detects high parse-failure rates and flags a likely format change instead of rendering empty sessions.
- Most Claude Code thinking traces are not persisted in local JSONL logs, so only `agy` thinking summaries are visible.
- Extension token numbers are character heuristics (~4 chars/token, accented chars weighted 2x), not exact tokenizer output.

Would appreciate feedback on the heuristics, log-parsing edge cases, or security review of the local server.
