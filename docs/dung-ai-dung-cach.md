# Dùng AI đúng cách: tóm tắt từ tài liệu chính thức

Tóm tắt tiếng Việt từ tài liệu của Anthropic, OpenAI và Google. Lấy ngày **2026-11-30**. Mỗi ý ghi nguồn. Đây là bản tóm tắt, cần chi tiết thì mở link gốc.
Câu cảnh báo trong `canh-bao.js` dựa trên tài liệu này (bảng ở cuối). Mục h (tiện ích Chrome cho chat web) cũng dùng lại phần "Chat web".

Nguồn (mã ngắn dùng bên dưới):

| Mã | Link | Ghi chú |
|---|---|---|
| CC-best | https://code.claude.com/docs/en/best-practices | link cũ anthropic.com/engineering/claude-code-best-practices chuyển về đây |
| CC-costs | https://code.claude.com/docs/en/costs | |
| CC-ctx | https://code.claude.com/docs/en/context-window | |
| CC-sub | https://code.claude.com/docs/en/sub-agents | |
| CC-mem | https://code.claude.com/docs/en/memory | |
| CC-model | https://code.claude.com/docs/en/model-config | chỉ đọc được một phần |
| CX-agents | https://learn.chatgpt.com/docs/agent-configuration/agents-md | link cũ developers.openai.com/codex/guides/agents-md chuyển về đây |
| CX-prompt | https://learn.chatgpt.com/codex/prompting | |
| CX-slash | https://learn.chatgpt.com/codex/reference/slash-commands | trang này ghi cho app ChatGPT desktop |
| OA-prompt | https://developers.openai.com/api/docs/guides/prompt-engineering | |
| OA-upload | https://help.openai.com/en/articles/8555545 | |
| GM-cmd | https://geminicli.com/docs/reference/commands | |
| GM-md | https://geminicli.com/docs/cli/gemini-md | |
| GM-cache | https://geminicli.com/docs/cli/token-caching | |
| GM-cfg | https://geminicli.com/docs/reference/configuration | chỉ đọc được một phần |
| GM-ignore | https://geminicli.com/docs/cli/gemini-ignore | |
| GG-prompt | https://aistudio.google.com/docs/prompting-strategies | link cũ ai.google.dev/... chuyển về đây |
| GG-long | https://aistudio.google.com/docs/long-context | |
| GG-apps | https://support.google.com/gemini/answer/16275805 | |

**Chưa kiểm được:** trang trợ giúp claude.ai (support.claude.com) về giới hạn dùng và hội thoại dài, không tải được trong phiên này. Bảng cỡ context theo gói của ChatGPT cũng chưa tìm thấy. Phần chat web của Claude/ChatGPT bên dưới vì thế còn mỏng.

## 1. Context: điều quan trọng nhất

Mỗi lượt, model đọc lại toàn bộ hội thoại. Context càng dài thì mỗi lượt càng tốn, càng chậm, và trả lời kém tập trung hơn.

- **Đổi sang việc khác thì `/clear`.** Context cũ chen chỗ file cần dùng và tốn token ở mọi tin nhắn sau. `/clear` không tốn gì. Muốn quay lại thì `/rename <tên>` trước, rồi `/resume`. (CC-costs, CC-ctx)
- **Còn làm tiếp việc cũ thì `/compact <trọng tâm>`**, vd `/compact giữ phần sửa lỗi đăng nhập`. Có thể ghi sẵn mục `# Compact instructions` trong CLAUDE.md. Lưu ý: `/compact` phải đọc cả hội thoại nên compact một context lớn cũng là một lượt lớn. (CC-costs, CC-ctx)
- Compact một phần: `/rewind` → chọn tin nhắn → "Summarize from here / up to here". (CC-ctx)
- Model hiện tại có context 1M và tự compact khi gần đầy (khoảng 967k). Hết chỗ không có nghĩa là hết phiên. Nhưng vẫn nên `/clear` giữa các việc vì context gọn thì rẻ và đúng hơn. (CC-model, CC-best)
- Sau compact, chỉ CLAUDE.md gốc được nạp lại. Dặn dò chỉ nói trong hội thoại có thể mất, nên ghi vào CLAUDE.md. (CC-mem)
- Xem cái gì đang chiếm chỗ: `/context`. Xem token đã dùng: `/usage`. Có thể đặt thanh trạng thái để luôn thấy. (CC-ctx, CC-costs)
- Dấu hiệu phiên quá dài: context lớn, nghỉ quá thời gian cache rồi quay lại (cache mất, phải đọc lại hết). Cache giữ khoảng 1 giờ với gói đăng ký, 5 phút với API key. (CC-costs, CC-best)
- Codex: `/compact` nén hội thoại, `/new` mở hội thoại trắng cùng thư mục, `/status` xem mức dùng context và giới hạn. (CX-slash)
- Gemini CLI: `/compress` thay cả context bằng bản tóm tắt; `/clear` xoá context, mở phiên mới (Ctrl+L chỉ xoá màn hình); `/stats` xem token. Tự nén khi dùng 50% context (`model.compressionThreshold` = 0.5). (GM-cmd, GM-cfg)

## 2. Lượt đầu nặng: CLAUDE.md, MCP, skill

- CLAUDE.md nạp vào **mọi** phiên. Giữ dưới 200 dòng mỗi file. Hướng dẫn quy trình dài thì chuyển sang skill (chỉ nạp khi dùng). Rule không có `paths` nạp mọi phiên; rule có `paths` chỉ nạp khi chạm file khớp. Ghi chú trong `<!-- -->` bị bỏ trước khi nạp nên không tốn token. `@import` không giảm token. (CC-costs, CC-mem)
- MCP: định nghĩa công cụ đã hoãn nạp mặc định, nhưng tên công cụ và lời dặn của server vẫn vào context dù không dùng. Tắt server không dùng bằng `/mcp`. Ưu tiên công cụ dòng lệnh (`gh`, `gcloud`…) vì không thêm danh sách công cụ. (CC-costs, CC-best)
- Codex: AGENTS.md gộp từ gốc xuống thư mục hiện tại, tối đa 32 KiB (`project_doc_max_bytes`). Giữ ngắn, đặt luật gần chỗ làm việc. Sửa xong phải mở lại Codex. (CX-agents)
- Gemini CLI: GEMINI.md gửi kèm **mọi** prompt (toàn cục `~/.gemini/GEMINI.md` + các thư mục cha + thư mục công cụ chạm tới). `/memory show` xem nội dung đã nạp. Tách file lớn bằng `@./file.md`. Ẩn bớt công cụ MCP: `excludeTools` / `includeTools` từng server; bỏ file khỏi tầm nhìn: `.geminiignore`. (GM-md, GM-cfg, GM-ignore)

## 3. Sub-agent: nên dùng, nhưng biết giá

- Anthropic **khuyên dùng** sub-agent khi một việc phụ sẽ làm ngập context chính bằng kết quả tìm kiếm, log, nội dung file mà sau đó không cần nữa. Chỉ bản tóm tắt quay về. (CC-sub, CC-costs, CC-ctx)
- Giá: mỗi sub-agent tốn token riêng khi chạy và tính vào cùng giới hạn dùng. Sub-agent mới bắt đầu từ đầu, không thấy hội thoại. Fork dùng lại cache của phiên cha nên rẻ hơn sub-agent mới. (CC-sub)
- Giảm giá: đặt `model: haiku` cho việc đơn giản, xin tóm tắt ngắn, giới hạn công cụ (vd chỉ `Read, Grep, Glob`), xem `/usage`. (CC-costs, CC-best)
- "Hết context hiếm khi còn là lý do để dùng sub-agent": giờ dùng chủ yếu để làm song song và để rà soát độc lập. Việc cần trao đổi qua lại nhiều thì để ở phiên chính. (CC-best, CC-sub)
- Agent teams tốn khoảng **7 lần** token so với phiên thường (khi các thành viên chạy chế độ plan). (CC-costs)

## 4. Agent loay hoay

- **Sửa 2 lần không được thì `/clear` và viết prompt tốt hơn**, đừng sửa lần thứ 3 trong context đã rối. (CC-best)
- `Esc` dừng ngay, giữ phần đã làm. `/rewind` (hoặc Esc 2 lần) quay lại code / hội thoại / cả hai. Checkpoint chỉ khôi phục file sửa bằng công cụ sửa file, không khôi phục file đổi qua lệnh Bash. (CC-best)
- Gemini CLI: `/rewind` (Esc 2 lần); `/restore` quay file về trước khi công cụ chạy (phải bật checkpointing). (GM-cmd)
- Lỗi: đưa cách tái hiện + ràng buộc; bảo agent chạy lại bước tái hiện, lint, bộ test nhỏ nhất liên quan, rồi báo lệnh + kết quả. (CX-prompt)

## 5. Kết quả lớn, log, ảnh, trình duyệt

- Lọc trước khi đưa vào context: hook PreToolUse chỉ giữ 100 dòng cuối của output test; grep `ERROR` trong log 10.000 dòng giảm "từ hàng chục nghìn token xuống vài trăm". (CC-costs)
- Việc ra nhiều chữ (chạy test, đọc tài liệu, đọc log) giao cho sub-agent để chỉ tóm tắt quay về. (CC-costs)
- Yêu cầu cụ thể: yêu cầu mơ hồ làm agent quét rộng, đọc nhiều file. (CC-costs)
- Tài liệu không ghi số cho chi phí trình duyệt / ảnh. Ảnh chụp màn hình dùng để đối chiếu giao diện là cách được khuyên (CC-best), nhưng mỗi ảnh nằm lại trong context đến khi `/clear` hoặc compact. Ngưỡng ảnh/trình duyệt của Mắt Agent là số đo từ nhật ký thật, không phải số của nhà cung cấp.

## 6. Chọn model, suy nghĩ

- Sonnet làm tốt phần lớn việc code và rẻ hơn Opus; để Opus cho quyết định kiến trúc khó. Đổi bằng `/model`. Đổi model chính cũng đổi theo sub-agent nào thừa kế model. (CC-costs, CC-model)
- Token suy nghĩ tính như token output. Giảm bằng `/effort`. (CC-costs)
- Việc phức tạp: bật plan mode (Shift+Tab) để tránh làm lại tốn kém. Codex: `/plan` trước, chia mốc rồi giao từng mốc. (CC-costs, CX-prompt)
- Số tham khảo: trung bình khoảng 13 USD/ngày làm việc/lập trình viên; 90% người dùng dưới 30 USD/ngày. (CC-costs)

## 7. Viết prompt (cả 3 hãng)

- Nói rõ mục tiêu, ngữ cảnh, dạng kết quả, giới hạn (cái gì không được đổi). (CX-prompt, GG-prompt)
- Tách các phần bằng tiêu đề Markdown hoặc thẻ XML. (OA-prompt, GG-prompt)
- Phần cố định (hướng dẫn, tài liệu tham khảo) để đầu, phần thay đổi để cuối → tận dụng cache. (OA-prompt)
- Tài liệu dài: để toàn bộ tài liệu trước, câu hỏi ở cuối, kèm câu nối kiểu "Dựa vào nội dung trên…". (GG-long)
- Cho vài ví dụ mẫu cùng định dạng; quá nhiều ví dụ dễ bắt chước máy móc. (GG-prompt, OA-prompt)
- Việc phức tạp thì tách thành chuỗi prompt nhỏ. (GG-prompt)

## 8. Chat web (cho mục h: tiện ích Chrome)

- **Gemini Apps:** giới hạn tính theo lượng tính toán, làm mới mỗi 5 giờ đến khi chạm giới hạn tuần. Context: không gói 32k, AI Plus 128k, AI Pro và Ultra 1M token. Khuyên **mở chat mới khi đổi chủ đề** vì lịch sử dài tốn lượt dùng. (GG-apps)
- **ChatGPT:** file văn bản tối đa 2 triệu token/file, ảnh 20 MB, tối đa 80 file mỗi 3 giờ (bản miễn phí 3 file/ngày). Dự án: Free 5 file, Go/Plus 25, Pro/Business 40. (OA-upload)
- **claude.ai:** chưa kiểm (xem đầu trang). Nguyên tắc chung giống Claude Code: mỗi tin nhắn đọc lại cả hội thoại, nên đổi chủ đề thì mở chat mới.
- Gợi ý cho tiện ích: ước lượng độ dài (ký tự/4), so với cỡ context của gói nếu biết; cảnh báo "đổi chủ đề → chat mới" khi hội thoại dài; cảnh báo đính kèm/dán quá dài.

## 9. Bảng: luật cảnh báo của Mắt Agent → lời khuyên + nguồn

| Luật (`canh-bao.js`) | Ngưỡng mặc định | Lời khuyên trong cảnh báo | Nguồn |
|---|---|---|---|
| `ctxVang` | context > 150k | Đổi việc thì `/clear` (miễn phí); còn việc cũ thì `/compact <trọng tâm>`. `/context` xem cái gì chiếm chỗ | CC-costs, CC-ctx |
| `ctxDo` | context > 250k | Như trên, gấp hơn. Ghi "bước tiếp theo" ra file rồi `/clear`; `/compact` lúc này cũng là một lượt rất lớn | CC-costs, CC-mem |
| `luotDau` | lượt đầu > 75k | `/context` xem phần nạp sẵn; tắt MCP không dùng bằng `/mcp`; CLAUDE.md < 200 dòng, quy trình dài chuyển sang skill | CC-costs, CC-mem |
| `luotGoi` | > 120 lần gọi | Nhiều việc trong 1 phiên: `/rename` rồi `/clear` giữa các việc, `/resume` khi cần quay lại | CC-costs |
| `tongToken` | > 20M | `/usage` xem mức dùng; Sonnet cho việc thường; `/effort` thấp hơn; tách việc | CC-costs |
| `loiLap` | cùng lệnh/file lỗi ≥ 3 | Agent loay hoay: `Esc` dừng; sửa 2 lần không được thì `/clear` + prompt rõ hơn; `/rewind` để quay lại | CC-best |
| `trinhDuyet` | > 15 lần | Ưu tiên đọc code, `curl`, công cụ dòng lệnh; mỗi bước trình duyệt thêm ảnh/trang vào context | CC-costs (CLI hơn MCP); số đo nội bộ |
| `anh` | > 8 ảnh | Ảnh nằm lại trong context: xong phần giao diện thì `/compact` hoặc `/clear` | CC-best; số đo nội bộ |
| `subagent` | ≥ 8 (trước là 5) | **Đổi ý**: sub-agent được khuyên dùng để giữ context chính gọn, chỉ báo khi quá nhiều. Gợi ý `model: haiku`, xin tóm tắt ngắn, xem `/usage` | CC-sub, CC-costs, CC-best |
| `ketQuaLon` | 1 kết quả > 100k ký tự | Lọc trước (grep, tail, hook) hoặc giao sub-agent đọc rồi tóm tắt | CC-costs |
| `docLai` / `docTo` | cùng 1 file & đoạn ≥ 3 lần / nguyên file > 30k ký tự | Dùng Grep tìm trước, chỉ đọc đoạn cần (`offset`/`limit`) | CC-costs (lọc trước, tránh đọc thừa); kinh nghiệm dùng thực tế |
| `xoaLieu` | bật (`true`) | Dùng Thùng rác (`gio trash`/`trash`) thay `rm -rf`; tải script về đọc trước khi chạy thay `curl`/`wget \| sh`; xem đủ `diff` (không cắt bằng `head`) trước khi xoá | CC-best (checkpoint không khôi phục lệnh Bash); kinh nghiệm dùng thực tế |
| `khongGoiYHaModel` | tắt (`false`, tuỳ chọn của `tongToken`) | Đặt `true` trong `canh-bao.json` để `tongToken` chỉ nhắc `/usage` và tách phiên, bỏ gợi ý hạ model / `/effort` | kinh nghiệm dùng thực tế (tắt phần gợi ý hạ model từ CC-costs khi muốn giữ chất lượng) |
