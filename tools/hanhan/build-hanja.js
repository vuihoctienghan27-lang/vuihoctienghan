// Tạo public/assets/js/hanhan-hanja.js: chữ Hán của từng gốc và từng từ ở trang hanhan.html
// (chỉ chữ Hán, âm Hán Việt, nghĩa ngắn; phần giảng riêng của giáo viên trong teaching.json không đưa ra). Chạy: node tools/hanhan/build-hanja.js
const fs = require('fs'), path = require('path');
const at = (p) => path.join(__dirname, '../..', p);
const { roots } = JSON.parse(fs.readFileSync(at('tools/hanhan/teaching.json'), 'utf8'));
const html = fs.readFileSync(at('public/hanhan.html'), 'utf8');
const dict = new Function(html.slice(html.indexOf('var hanDict = ['), html.indexOf('var rootDetails')) + ';return hanDict')();
const out = {};
for (const r of dict) {
  const t = roots.find((x) => x.root === r.root);
  out[r.root] = { r: t.hanja.map((h) => [h.c, h.hv, h.g]), w: r.words.map((w) => { const x = t.words.find((y) => y.w === w.w); return `${x.h}:${x.i}:${x.hv}`; }) };
}
fs.writeFileSync(at('public/assets/js/hanhan-hanja.js'), `// Tạo bằng tools/hanhan/build-hanja.js, không sửa tay\nvar hanhanHanja = {\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n};\n`);
console.log(`${dict.length} gốc`);
