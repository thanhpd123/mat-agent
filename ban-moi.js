// Kiểm tra bản mới: hỏi API Releases của GitHub tối đa 1 lần/ngày (kết quả lưu ở ban-moi.json).
// Đây là kết nối ra ngoài DUY NHẤT của trạm; chỉ gửi yêu cầu GET, không kèm dữ liệu gì của máy.
// Tắt: mat-agent --khong-kiem-ban-moi.
'use strict';
const fs = require('fs');
const path = require('path');
const { dbg } = require('./nhat-ky');

const API = 'https://api.github.com/repos/thanhpd123/mat-agent/releases/latest';   // bản chính thức mới nhất (bỏ nháp, rc)
const NGAY = 86400000;

// '0.4.0-rc1' → [0,4,0, rc?] ; bản chính thức lớn hơn rc cùng số.
function tach(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(String(v || '').trim());
  return m ? { so: [+m[1], +m[2], +m[3]], pre: m[4] || '' } : null;
}
function moiHon(a, b) {   // a mới hơn b?
  const x = tach(a), y = tach(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x.so[i] !== y.so[i]) return x.so[i] > y.so[i];
  if (x.pre === y.pre) return false;
  if (!x.pre) return true;          // 1.0.0 > 1.0.0-rc1
  if (!y.pre) return false;
  return x.pre.localeCompare(y.pre, 'en', { numeric: true }) > 0;
}

function layJson(url, version) {
  const mod = url.startsWith('https:') ? require('https') : require('http');
  return new Promise((ok, loi) => {
    const req = mod.get(url, { headers: { 'user-agent': `mat-agent/${version}`, accept: 'application/vnd.github+json' }, timeout: 10000 }, (r) => {
      let d = ''; r.setEncoding('utf8');
      r.on('data', (c) => { d += c; if (d.length > 1e6) req.destroy(new Error('quá lớn')); });
      r.on('end', () => { if (r.statusCode !== 200) return loi(new Error('HTTP ' + r.statusCode)); try { ok(JSON.parse(d)); } catch (e) { loi(e); } });
    });
    req.on('timeout', () => req.destroy(new Error('hết giờ')));
    req.on('error', loi);
  });
}

// Trả { ban, url } nếu có bản mới hơn `version`, không thì null. Lỗi mạng: dùng kết quả cũ, không báo gì.
async function kiem({ version, confDir, url = API, now = Date.now() }) {
  const file = path.join(confDir, 'ban-moi.json');
  let cu = null;
  try { cu = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  if (!cu || !(now - cu.luc < NGAY) || cu.luc > now) {
    try {
      const r = await layJson(url, version);
      const link = /^https:\/\/github\.com\//.test(r.html_url) ? r.html_url : 'https://github.com/thanhpd123/mat-agent/releases';
      cu = { luc: now, ban: String(r.tag_name || '').replace(/^v/, ''), url: link };
      try { fs.mkdirSync(confDir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(cu)); } catch (e) { dbg('ghi ban-moi.json', e); }
    } catch (e) { dbg('kiểm bản mới', e); if (!cu) return null; }
  }
  return cu.ban && moiHon(cu.ban, version) ? { ban: cu.ban, url: cu.url } : null;
}

module.exports = { kiem, moiHon, API };
