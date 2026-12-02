// Bài thử logic gợi ý (lệnh "/", nhắc khi gõ, chip gợi ý câu hỏi tiếp). Chạy bằng Node, không cần trình duyệt.
'use strict';
process.env.MAT_AGENT_LANG = 'vi';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../goi-y.js');
const L = require('../luat.js');

const ds = G.dsLenh();
const ten = (r) => r && r.ds.map((l) => l.ten);

test('lệnh "/": chỉ "/" ra cả danh sách; gõ tiếp thì lọc theo tên vi hoặc en', () => {
  assert.equal(G.khopLenh('/', ds).ds.length, G.LENH.length);
  assert.deepEqual(ten(G.khopLenh('/tom', ds)), ['tomtat']);
  assert.deepEqual(ten(G.khopLenh('/summ', ds)), ['tomtat'], 'gõ tên tiếng Anh');
  assert.deepEqual(ten(G.khopLenh('/TE', ds)), ['test'], 'không phân biệt hoa thường');
  assert.deepEqual(ten(G.khopLenh('  /dich​', ds)), ['dich'], 'bỏ khoảng trắng và ký tự rỗng của trình soạn thảo');
  assert.deepEqual(G.khopLenh('/khongco', ds).ds, [], 'không khớp: menu rỗng (vẫn là chế độ lệnh)');
});

test('lệnh "/": không phải lệnh thì null (menu đóng, Enter gửi bình thường)', () => {
  for (const s of ['', 'xin chào', '/tomtat thêm chữ', 'a /test', '/usr/bin/node', '//', '/' + 'a'.repeat(30), '/1+1']) {
    assert.equal(G.khopLenh(s, ds), null, JSON.stringify(s));
  }
});

test('lệnh "/": trang có menu "/" riêng thì dùng "//"', () => {
  assert.deepEqual(ten(G.khopLenh('//tom', ds, '//')), ['tomtat']);
  assert.equal(G.khopLenh('/tom', ds, '//'), null);
});

test('lệnh riêng: thêm mới, trùng tên thì thay lệnh sẵn, tên sai hoặc rỗng thì bỏ, tối đa 30', () => {
  const r = G.dsLenh([
    { ten: 'Review', mo: 'Xem code', chu: 'Xem lại code giúp mình' },
    { ten: 'test', mo: 'Test kiểu mình', chu: 'Viết test bằng vitest' },
    { ten: 'có cách', chu: 'x' }, { ten: 'rong', chu: '   ' }, null,
  ]);
  const review = r.find((l) => l.ten === 'review');
  assert.ok(review && review.rieng);
  assert.equal(G.noiDung(review, 'en').chu, 'Xem lại code giúp mình', 'lệnh riêng 1 ngôn ngữ');
  assert.equal(G.noiDung(r.find((l) => l.ten === 'test'), 'vi').chu, 'Viết test bằng vitest');
  assert.equal(r.length, G.LENH.length + 1);
  assert.equal(G.dsLenh(Array.from({ length: 50 }, (_, i) => ({ ten: 'l' + i, chu: 'x' }))).length, G.LENH.length + 30);
});

test('câu lệnh theo ngôn ngữ hội thoại', () => {
  assert.equal(G.doanNgonNgu('Làm sao để sửa lỗi này hả bạn'), 'vi');
  assert.equal(G.doanNgonNgu('How do I fix this error in my build?'), 'en');
  assert.equal(G.doanNgonNgu('ok'), 'vi', 'quá ngắn → mặc định');
  assert.equal(G.doanNgonNgu('ok', 'en'), 'en');
  const l = G.LENH[0];
  assert.match(G.noiDung(l, 'vi').chu, /^Tóm tắt/);
  assert.match(G.noiDung(l, 'en').chu, /^Summarize/);
});

test('nhắc khi gõ: log dài', () => {
  const log = Array.from({ length: 200 }, (_, i) => `12:00:${String(i % 60).padStart(2, '0')} INFO dòng ${i}`).join('\n');
  const n = G.nhacKhiGo(log, { token: 0 });
  assert.equal(n[0].loai, 'log');
  assert.match(n[0].chu, /200 dòng/);
  const loiNgan = Array.from({ length: 60 }, () => 'Error: something failed at module x y z with a long message here '.repeat(3)).join('\n');
  assert.equal(G.nhacKhiGo(loiNgan, {})[0].loai, 'log', 'ít dòng nhưng dài và giống log');
  assert.equal(G.nhacKhiGo('a'.repeat(20000), {})[0].loai, 'dan', 'dán dài nhưng không phải log → luật "dan" cũ');
});

test('nhắc khi gõ: câu mơ hồ', () => {
  for (const s of ['sửa đi', 'vẫn lỗi', 'không chạy', 'fix it', 'still not working', 'giúp mình sửa lại', 'tiếp đi']) {
    assert.ok(G.nhacKhiGo(s, {}).some((n) => n.loai === 'moHo'), s);
  }
  for (const s of ['sửa hàm tinhTong cho đúng khi mảng rỗng', 'fix `foo()`', 'lỗi TypeError ở dòng 12 file a.js khi bấm nút lưu', 'xin chào']) {
    assert.ok(!G.nhacKhiGo(s, {}).some((n) => n.loai === 'moHo'), s);
  }
});

test('nhắc khi gõ: nhiều câu hỏi; đổi chủ đề khi chat đã dài', () => {
  assert.ok(G.nhacKhiGo('Cái này là gì? Sao lại vậy? Sửa thế nào?', {}).some((n) => n.loai === 'nhieuHoi'));
  assert.ok(!G.nhacKhiGo('Cái này là gì? Sao lại vậy?', {}).some((n) => n.loai === 'nhieuHoi'));
  assert.ok(G.nhacKhiGo('à mà cho mình hỏi về CSS', { token: 60000 }).some((n) => n.loai === 'doiChuDe'));
  assert.ok(!G.nhacKhiGo('à mà cho mình hỏi về CSS', { token: 1000 }).some((n) => n.loai === 'doiChuDe'), 'chat ngắn thì thôi');
  assert.deepEqual(G.nhacKhiGo('   ', { token: 99999 }), []);
});

test('chip gợi ý: theo cấu trúc câu trả lời, tối đa 3, theo ngôn ngữ', () => {
  const nhan = (tra, ctx = {}) => G.goiYTiep(tra, ctx).map((c) => c.loai);
  assert.deepEqual(nhan({ chu: 'Đây là code.', code: 1 }), ['test', 'giaiCode']);
  assert.deepEqual(nhan({ chu: 'Các bước như sau.', buoc: 4 }), ['buoc1', 'ruiRo']);
  assert.deepEqual(nhan({ chu: 'Bảng so sánh.', bang: 1 }), ['bang']);
  assert.deepEqual(nhan({ chu: 'Ngắn thôi.' }), ['phanBien'], 'không có gì đặc biệt → phản biện');
  assert.deepEqual(nhan({ chu: 'x '.repeat(3000), code: 2, buoc: 5, bang: 1 }).length, 3);
  assert.deepEqual(nhan({ chu: 'Ok.', code: 1 }, { token: 60000 }), ['tomTat', 'test', 'giaiCode'], 'chat dài → tóm tắt đứng đầu');
  assert.deepEqual(nhan({ chu: 'Ok.' }, { token: 60000 }), ['tomTat', 'phanBien']);
  assert.equal(G.goiYTiep({ chu: 'Here is the code.', code: 1 }, { ngonNgu: 'en' })[0].nhan, 'Write tests');
});

test('chip gợi ý: AI đang hỏi lại thì không chen; sau /tomtat thì chỉ có "mở chat mới"', () => {
  assert.deepEqual(G.goiYTiep({ chu: 'Bạn dùng Windows hay Linux?', code: 1 }, {}), []);
  assert.deepEqual(G.goiYTiep({ chu: 'Which framework do you use? **', code: 1 }, {}), []);
  assert.deepEqual(G.goiYTiep({ chu: '' }, {}), []);
  const c = G.goiYTiep({ chu: '- Mục tiêu: …', code: 0 }, { sauTomTat: true });
  assert.equal(c.length, 1);
  assert.equal(c[0].hanhDong, 'moChatMoi');
});

test('đếm bước trong chữ thuần', () => {
  assert.equal(G.demBuoc('1. Cài\n2. Chạy\n3) Kiểm\nBước 4: Xong'), 4);
  assert.equal(G.demBuoc('Năm 2024. Giá 1.5 triệu'), 0);
});

test('chuỗi nhắc có đủ ở 2 ngôn ngữ (không trả về tên khoá)', () => {
  for (const k of ['hintLog', 'hintVague', 'hintManyQ', 'hintNewTopic']) assert.notEqual(L.M(k, 1, 2), k, k);
});

// ---- Gợi ý thông minh: dòng "»" do AI của trang viết ----
test('dòng "»": đọc 3 câu, bỏ markdown/ngoặc/đánh số, bỏ dòng khỏi phần chữ còn lại', () => {
  const r = G.tachDongGoiY('Đây là hàm cộng.\n\n» Viết test cho hàm này | "Thêm kiểm tra kiểu" | 3. Giải thích **độ phức tạp**');
  assert.deepEqual(r.cau, ['Viết test cho hàm này', 'Thêm kiểm tra kiểu', 'Giải thích độ phức tạp']);
  assert.equal(r.conLai, 'Đây là hàm cộng.');
  assert.deepEqual(G.tachDongGoiY('x\n**» a1 | b2**').cau, ['a1', 'b2'], 'bọc in đậm');
  assert.deepEqual(G.tachDongGoiY('x\n> » a1 ｜ b2').cau, ['a1', 'b2'], 'trích dẫn, dấu | toàn chiều rộng');
  assert.deepEqual(G.tachDongGoiY('x\n» a1 | b2 | c3 | d4 | a1').cau, ['a1', 'b2', 'c3'], 'tối đa 3');
  assert.deepEqual(G.tachDongGoiY('x\n» ok1 | ' + 'y'.repeat(201)).cau, ['ok1'], 'câu > 200 ký tự bị bỏ');
});

test('dòng "»": không nhận khi nằm trong khối code, ở giữa bài, hoặc rỗng', () => {
  assert.equal(G.tachDongGoiY('Ví dụ:\n```\n» a1 | b2\n```'), null);
  assert.equal(G.tachDongGoiY('» a1 | b2\n\nĐoạn sau 1\nĐoạn sau 2'), null);
  assert.equal(G.tachDongGoiY('x\n»   |  | '), null);
  assert.equal(G.tachDongGoiY('Không có gì đặc biệt.'), null);
  assert.equal(G.tachDongGoiY(''), null);
  assert.ok(G.laDongGoiY('  **» a'), 'laDongGoiY');
  assert.ok(!G.laDongGoiY('a » b'));
});

test('chip từ dòng "»": thay chip theo luật, nhãn dài được cắt, chat dài thêm "Tóm tắt & mở chat mới"; sau /tomtat vẫn là nút mở chat mới', () => {
  const dai = 'Làm bước 1 trước rồi dừng lại để mình kiểm tra kết quả trên máy đã nhé';
  const c = G.goiYTiep({ chu: '```x```', code: 1, ai: [dai, 'Bước 2'] }, { token: 100 });
  assert.deepEqual(c.map((x) => x.loai), ['ai', 'ai']);
  assert.equal(c[0].chu, dai, 'điền nguyên câu');
  assert.ok(c[0].nhan.length <= 60 && c[0].nhan.endsWith('…'));
  const dai2 = G.goiYTiep({ chu: 'x', ai: ['a1'] }, { token: L.MAC_DINH.daiVang + 1 });
  assert.deepEqual(dai2.map((x) => x.loai), ['ai', 'tomTat']);
  assert.deepEqual(G.goiYTiep({ chu: 'tóm tắt', ai: ['a1'] }, { sauTomTat: true }).map((x) => x.loai), ['moChat']);
  assert.deepEqual(G.goiYTiep({ chu: '', ai: ['a1'] }, {}).map((x) => x.chu), ['a1'], 'câu trả lời chỉ có dòng » vẫn ra chip');
});

test('câu dặn vi/en: nhắc đúng ký hiệu » và dấu ngăn |', () => {
  for (const t of Object.values(G.CAU_DAN)) { assert.match(t, /»/); assert.match(t, /" \| "/); }
});

test('AI đang hỏi lại (câu cuối không có "?") → không gợi ý theo luật; dòng "»" của AI thì vẫn dùng', () => {
  const hoi = 'Dự án của bạn hiện đang dùng thư viện test nào để mình viết đúng cú pháp? Ví dụ:\nJest\nVitest\nMocha (kèm Chai hoặc assert)\nNode.js test runner (node:test)\nBạn cũng cho mình biết thêm dự án dùng ES Modules (import/export) hay CommonJS (require/module.exports) nếu cần nhé.';
  assert.ok(G.aiDangHoi(hoi));
  assert.deepEqual(G.goiYTiep({ chu: hoi, code: 1, buoc: 4 }, {}), []);
  assert.ok(G.aiDangHoi('Which one do you prefer: A or B.'));
  assert.ok(!G.aiDangHoi('Đây là hàm cộng hai số. Gọi cong(1, 2) sẽ ra 3.'));
  assert.ok(!G.aiDangHoi('x'.repeat(1500) + ' Tại sao? Vì regex chặt.\n' + 'y'.repeat(400)), 'bài dài có câu hỏi tu từ ở giữa: không tính');
  assert.deepEqual(G.goiYTiep({ chu: hoi, ai: ['Dùng Vitest, ES Modules'] }, {}).map((c) => c.chu), ['Dùng Vitest, ES Modules']);
});
