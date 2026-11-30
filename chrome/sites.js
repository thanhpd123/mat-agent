// Bộ đọc từng trang chat. MỌI selector nằm ở đây: trang đổi giao diện thì chỉ sửa file này.
// Mỗi mục là danh sách thử lần lượt, lấy selector ĐẦU TIÊN tìm thấy phần tử (cái sau là dự phòng).
// Trang không đọc được thì nút trên trang hiện "?" và ghi selector nào đang trượt.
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
    },
    'chatgpt.com': {
      ten: 'ChatGPT', kho: 'Project',
      chat: /\/c\/./,
      hoi: ['[data-message-author-role="user"]'],
      dap: ['[data-message-author-role="assistant"]'],
      tep: ['[data-message-author-role="user"] img', '[data-testid*="attachment"]', '[data-message-author-role="user"] a[download]'],
      o: ['#prompt-textarea', '[contenteditable="true"]', 'textarea'],
    },
    'gemini.google.com': {
      ten: 'Gemini', kho: 'Gem',
      chat: /\/app\/.|\/gem\/[^/]+\/./,
      hoi: ['user-query .query-text', 'user-query'],
      dap: ['model-response message-content', 'model-response'],
      tep: ['user-query img', 'user-query uploader-file-preview', 'user-query [data-test-id*="file"]'],
      o: ['rich-textarea .ql-editor', '[contenteditable="true"]', 'textarea'],
    },
  };
  g.MatSites['chat.openai.com'] = g.MatSites['chatgpt.com'];
})(globalThis);
