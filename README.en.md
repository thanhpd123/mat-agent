# Mắt Agent

*(Vietnamese: "Eye of the Agent". Tiếng Việt: [README.md](README.md).)*

Watch what your agent (Claude Code, Antigravity CLI `agy`) is thinking, which commands it runs and which files it edits, live on your computer and your phone,
and **get warned when you use AI wastefully** (context far too long, repeated errors, too much browser use…). It only reads the logs and never controls the agent.
A tiny local dashboard, no dependencies.

<p><img src="docs/anh/man-hinh.png" alt="Mắt Agent on a computer (sample session)" width="640"> <img src="docs/anh/dien-thoai.png" alt="Mắt Agent on a phone (sample session)" width="200"></p>

*Screenshots come from a hand-written sample session, not real logs. The UI shown is the Vietnamese one; it switches to English by itself (see Language).* Landing page: https://thanhpd123.github.io/mat-agent/

## Download and install (no Node needed)
Get the files from the [Releases](https://github.com/thanhpd123/mat-agent/releases/latest) page:

**Windows 10/11**: download `mat-agent-…-windows-x64.zip`, unzip it, double-click `mat-agent.exe` and answer `Y` to install it as a background service.
Your browser opens the Mắt Agent page by itself, and it starts whenever you turn the computer on. Windows may show "Windows protected your PC"
because the file is not code-signed: click *More info → Run anyway*.

**Linux x64**:
```
tar -xzf mat-agent-*-linux-x64.tar.gz
./mat-agent/mat-agent cai-dat      # copies to ~/.local/bin, enables a systemd user service, prints the link
```

Through a package manager (from 1.0): Windows `scoop bucket add mat-agent https://github.com/thanhpd123/mat-agent` then `scoop install mat-agent/mat-agent`; Arch/Omarchy `yay -S mat-agent-bin`. Then `mat-agent cai-dat`. Details: [dong-goi/README.md](dong-goi/README.md) (Vietnamese).

Uninstall: `mat-agent go-cai-dat` (Windows: open cmd in `%LOCALAPPDATA%\Programs\mat-agent` and run `mat-agent go-cai-dat`).

The command names are Vietnamese (`cai-dat` = install, `go-cai-dat` = uninstall, `mo` = open, `doi-ma` = change code); `install`, `uninstall` and `open` also work.

## Usage
- Open: on Linux find **Mắt Agent** in the app menu (or run `mat-agent mo`); on Windows double-click `mat-agent.exe`. If it already runs in the background it just opens a window, otherwise it starts first.
- The default is **compact** mode: it shows only what you asked, what steps the agent took (in plain words) and what it answered. Untick "compact" under the *filter* button to see full commands and results.
- Watch from a phone on the same WiFi: `mat-agent --lan`, then scan the QR code (stop the background copy first). Change the port: `--port 4322`.
- All commands: `mat-agent --help`.

## Language (Vietnamese / English)
The web UI, warning messages, `--help` and command output come in Vietnamese and English. Command names, flags (`cai-dat`, `--khong-canh-bao`…), config paths and the API format do not change.
- **Station and commands (Node)**: `--lang vi|en` > the `MAT_AGENT_LANG` variable > `LC_ALL` > `LC_MESSAGES` > `LANG` (the first one that has a value, ignoring `C`/`POSIX`). A value starting with `vi` gives Vietnamese, anything else gives English. If none is set: Windows follows the system language, elsewhere it falls back to Vietnamese.
  If your machine has `LANG=en_US.UTF-8` and you want Vietnamese: run `mat-agent --lang vi`, or set `MAT_AGENT_LANG=vi` (for the background service: `systemctl --user edit mat-agent`, add `[Service]` and `Environment=MAT_AGENT_LANG=vi`).
- **Web UI**: follows the browser language (`navigator.language`); if the station is forced with `--lang` or `MAT_AGENT_LANG`, the web UI follows the station.
- **Chrome extension**: follows the browser language (`chrome.i18n`, folder `chrome/_locales/`); any language other than Vietnamese gets English.
- `--debug` messages and internal errors stay in Vietnamese. To add a language: the string tables are `i18n.js` (Node), `public/i18n.js` (web) and `chrome/_locales/` (extension); the test `thu/i18n.test.js` checks that every key exists.

## Warnings about wasteful AI use
The station watches every Claude/agy session written in the last 30 minutes and pops a desktop notification (Linux: `notify-send`, Windows: system notification) when:
the context is too big (>150k yellow, >250k red), too many model calls, an overloaded first turn (MCP/skills), the same command/file fails again and again,
heavy browser or screenshot use, too many sub-agents (they are recommended for keeping context small, so it only warns at 8 or more), tool results that are too long, re-reading the same file repeatedly or loading a large file in full, risky shell commands (`rm -rf`, `curl`/`wget | sh`, `diff | head` right before deleting), or the session's total tokens are very high.
Each kind is reported once per session. Click **View session** on the notification to open that exact session.
Every warning comes with the command to run (`/clear`, `/compact`, `/context`, `/mcp`…), taken from the official Anthropic, OpenAI and Google documentation: see [docs/dung-ai-dung-cach.md](docs/dung-ai-dung-cach.md) (Vietnamese).

- Thresholds: `~/.config/mat-agent/canh-bao.json` (created on first run; the station reloads it after you save). `"bat": false` turns the notifications off; `"khongGoiYHaModel": true` omits the lower-model/`/effort` suggestion in `tongToken`.
- In the UI: a health line under the session picker (context, calls, tokens, number of warnings; click for details).
- Test a notification: `mat-agent --thu-thong-bao`. Run without warnings: `mat-agent --khong-canh-bao`.

## Chrome extension for web chat (experimental)
Folder [`chrome/`](chrome/): warnings while you chat on **claude.ai, chatgpt.com, gemini.google.com**. No station needed.
- Install: **[Mắt Agent on the Chrome Web Store](https://chromewebstore.google.com/detail/eiipbgdmffmmekipmkadlohidbhclijn)** → **Add to Chrome**.
- From source (latest, not yet on the Store): open `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → pick the `chrome/` folder.
- A small button such as `👁 ≈45k · 23 prompts` sits at the right of the chat page. Click it for details and advice.
- Warnings: long conversation (>40k tokens yellow, >100k red, estimated), >30 prompts, ≥5 files/images, an over-long paste in the input box (shown on the page only).
  Desktop notifications once per kind per conversation; an old conversation that is already long when opened only changes colour, with no notification.
- **Chat suggestions** (since 0.3.0; they only fill the input box, never send):
  - Type `/` in the chat box (`//` on Claude, which has its own `/` menu) → a menu of prompt templates: `/summary`, `/short`, `/steps`, `/critique`, `/test`, `/explain`, `/translate`, `/suggest`. ↑↓ select, Enter fill, Esc close. Add your own in Options.
  - While typing: tips for an over-long log paste, a too-vague prompt ("fix it"), several questions in one message, a topic switch in an already long chat.
  - **Smart follow-up suggestions** (0.4.0): Options → **Copy instruction**, paste it once into the site's settings (Claude: Settings → Profile; ChatGPT: Personalization → Custom instructions; Gemini: Saved info), or type `/suggest` at the start of a chat (Gemini often ignores Saved info). The AI then adds a `» … | … | …` line with 3 follow-ups that fit the whole chat; the extension hides it and shows the first one as **ghost text in the input box**: press **Tab** to accept (switch to chips in Options). The extension calls no AI, it only reads the line the site's AI wrote. Mobile apps still show the `»` line, and the site's Copy button copies it too.
  - Not set up: rule-based ideas based on the answer (code: "Write tests"; steps: "Do step 1 first"…). Nothing is suggested while the AI is asking you a question.
  - After `/summary`: **Open new chat with this summary** opens a new chat with the summary pasted in.
- Thresholds / off: click the extension icon.
- It only reads the text visible on the page, **on your computer**, and sends nothing anywhere. Token counts are estimates (≈ 4 characters/token, accented text counts double), not real numbers.
- If a site changes its layout the button (and the extension icon) shows `?`. A wrong count: click **Report misread** in the details panel, which opens a pre-filled Issue (only the counts + selectors, never chat content). The fix goes in the selectors in `chrome/sites.js` (all selectors live there).

## Security
- By default only this computer can see it. `--lan` opens it to the local network. `--lan` is **http (not encrypted)**: the access code and the logs cross the WiFi as plain text, so use it only on home WiFi / a network you trust.
- All data needs the access code (stored in `~/.config/mat-agent/token`, on Windows `%APPDATA%\mat-agent\token`).
  If a link leaks, `mat-agent doi-ma` creates a new code and the old links stop working at once (no restart needed).
- Strings that look like secret keys (`sk-…`, `ghp_…`, `AKIA…`, JWT, `Bearer …`, SSH private keys) are masked as `sk-•••` in the UI and notifications. The log files are not modified. Turn off: `--khong-che`.
- The station only accepts requests addressed to this machine's own name/IP (against DNS rebinding), and pages carry a CSP that blocks foreign scripts.
- Log-reading errors are ignored silently by default; run `mat-agent --debug` to print them to the terminal.
- **The only outgoing connection**: the station asks `api.github.com` whether a newer release exists, at most once a day, sending nothing about your machine; when there is one the UI shows a "New version" strip. Turn off: `--khong-kiem-ban-moi`.
- Report security issues: see [SECURITY.md](SECURITY.md) (report privately, please do not open a public Issue). Releases and changes: [CHANGELOG.md](CHANGELOG.md) (Vietnamese).

## Run from source
Needs Node.js 18+ (packaging needs Node 25.5+).
- Run: `node server.js` (on Linux you can symlink `~/.local/bin/mat-agent` → `server.js`; on Windows: `mat-agent.cmd`). Install as a background service: `node server.js cai-dat`.
- Tests: `npm test` (nothing to install; the Chrome extension tests need Chromium/Chrome and are skipped without it). The log samples in `thu/mau/` are hand-written, not real logs.
- Single-file build: `node build.js` (run it on Linux; needs `tar` and `zip`) → `dist/` has the Linux + Windows builds, the Chrome extension (.zip) and `SHA256SUMS.txt`. Pushing a tag `vX.Y.Z` (matching `package.json` and `VERSION` in `server.js`) makes GitHub Actions build and create a draft Release.
  The script downloads the matching official Node from nodejs.org itself and verifies its SHA256.

## Limits
- It reads Claude Code (`~/.claude/projects`) and Antigravity CLI `agy` (`~/.gemini/antigravity-cli/conversations`, SQLite files; needs Node ≥ 22.5, which the single-file build already includes). Most of Claude's thinking is not written to its logs, so it cannot be shown; compact mode skips it. agy stores thinking summaries, so those can be shown.
- Claude Code and agy do not publish their log formats (agy: protobuf inside SQLite); the field numbers were worked out from real logs (Claude Code 2.x, agy 1.5.20). When most of a log cannot be read, the UI shows **"may have changed its log format"** instead of an empty screen: update Mắt Agent or report it in Issues. agy sub-agent sessions and Gemini CLI (`gemini`) are not read yet.
- Windows notifications have not been tested much; reports in Issues help.
- Over WiFi (http) a phone can only "Add to home screen", not install it as a full PWA (that needs https, for example Tailscale).
