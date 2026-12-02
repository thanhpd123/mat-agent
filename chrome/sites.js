// Bộ đọc từng trang chat. MỌI selector nằm ở đây: trang đổi giao diện thì chỉ sửa file này.
// Mỗi mục là danh sách thử lần lượt, lấy selector ĐẦU TIÊN tìm thấy phần tử (cái sau là dự phòng).
// Trang không đọc được thì nút trên trang hiện "?" và ghi selector nào đang trượt.
// kichHoat (tuỳ chọn): phím mở menu lệnh trên trang đó, mặc định "/"; trang đã có menu "/" riêng thì đặt "//".
(function (g) {
  'use strict';
  g.MatSites = {
    'claude.ai': {
      ten: 'Claude', kho: 'Project',
      chat: /^\/chat\/./,                         // đường dẫn của 1 hội thoại (trang chủ / mới thì không tự báo lỗi đọc)
      hoi: ['[data-testid="user-message"]'],
      dap: ['.font-claude-response', '.font-claude-message', '[data-is-streaming]'],
      tep: ['[data-testid="file-thumbnail"]', '[data-testid*="attachment"]'],
      o: ['div.ProseMirror[contenteditable="true"]', '[contenteditable="true"]', 'textarea'],
      khung: ['fieldset', 'form'],               // khung ô nhập: lớp gợi ý nằm ngay trên khung này
      dangTraLoi: ['[data-is-streaming="true"]'],  // có phần tử này = AI đang viết (chưa hiện chip gợi ý)
      moi: 'https://claude.ai/new',             // trang chat mới (nút "Mở chat mới với bản tóm tắt")
      kichHoat: '//',                            // claude.ai đã có menu "/" riêng (thử 2/12/2026): tiện ích dùng "//"
      // chữ giữ chỗ của ô nhập (làm trong suốt khi tiện ích hiện gợi ý chữ mờ trong ô)
      giuCho: ['.ProseMirror p.is-empty::before', '.ProseMirror p.is-editor-empty::before', '.ProseMirror [data-placeholder]::before'],
    },
    'chatgpt.com': {
      ten: 'ChatGPT', kho: 'Project',
      chat: /\/u?c\/./,                          // /c/… (đã đăng nhập), /uc/… (chưa đăng nhập, 12/2026)
      // 12/2026 bản đăng nhập: data-user-message-bubble / data-chatgpt-assistant-response, ô nhập ProseMirror không còn id,
      // khối code là ô CodeMirror sửa được (do.js/goi-y-ui.js bỏ qua ô nhập nằm trong khối code).
      hoi: ['[data-message-author-role="user"]', '[data-message-role="user"]', '[data-user-message-bubble]'],
      dap: ['[data-message-author-role="assistant"]', '[data-message-role="assistant"]', '[data-chatgpt-assistant-response]', '[data-dil-response]'],
      tep: ['[data-message-author-role="user"] img', '[data-message-role="user"] img', '[data-testid*="attachment"]', '[data-message-author-role="user"] a[download]', '[data-chatgpt-search-unit-key$=":user"] img'],
      o: ['#prompt-textarea', 'div.ProseMirror[data-composer-markdown]', '[data-composer-input] [contenteditable="true"]', '[contenteditable="true"]', 'textarea'],
      khung: ['form', '[data-composer-body]', '[data-type="unified-composer"]'],
      dangTraLoi: ['[data-testid="stop-button"]', 'button[aria-label*="Stop" i]', 'button[aria-label*="Dừng" i]', '[data-talvt-turn-state="in_progress"]'],
      moi: 'https://chatgpt.com/',
      giuCho: ['.ProseMirror p.placeholder::before', '.ProseMirror [data-placeholder]::before', '#prompt-textarea::placeholder'],
    },
    'gemini.google.com': {
      ten: 'Gemini', kho: 'Gem',
      chat: /\/app\/.|\/gem\/[^/]+\/./,
      hoi: ['user-query .query-text', 'user-query'],
      dap: ['model-response message-content', 'model-response'],
      tep: ['user-query img', 'user-query uploader-file-preview', 'user-query [data-test-id*="file"]'],
      o: ['rich-textarea .ql-editor', '[contenteditable="true"]', 'textarea'],
      khung: ['input-area-v2', '.input-area-container', 'form'],
      dangTraLoi: ['button.stop', 'button[aria-label*="Stop" i]', 'button[aria-label*="Dừng" i]'],
      moi: 'https://gemini.google.com/app',
      giuCho: ['.ql-editor.ql-blank::before'],
    },
  };
  g.MatSites['chat.openai.com'] = g.MatSites['chatgpt.com'];
})(globalThis);
