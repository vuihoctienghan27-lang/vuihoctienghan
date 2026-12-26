// Test dữ liệu trang Hán Hàn: node tests/hanhan.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
const html = read('hanhan.html');
const from = html.indexOf('var hanDict');
const { hanDict, rootDetails } = new Function(`${html.slice(from, html.indexOf('</script>', from))};return { hanDict, rootDetails }`)();
const hanja = new Function(`${read('assets/js/hanhan-hanja.js')};return hanhanHanja`)();

assert.equal(new Set(hanDict.map((r) => r.root)).size, hanDict.length);
for (const r of hanDict) {
  const info = hanja[r.root];
  assert.ok(info && rootDetails[r.root], `${r.root}: thiếu chữ Hán hoặc giải thích, chạy lại tools/hanhan/build-hanja.js`);
  assert.equal(info.w.length, r.words.length, `${r.root}: lệch số từ, chạy lại tools/hanhan/build-hanja.js`);
  const used = new Set();
  r.words.forEach((w, i) => {
    const [h, at, hv] = info.w[i].split(':');
    assert.ok(hv && h.length === w.w.length, `${w.w}: ${h} ${hv}`);
    assert.ok(info.r.some((x) => x[0] === h[at]), `${w.w}: chữ ${h[at]} không có trong gốc ${r.root}`); // không thì từ biến mất khỏi sơ đồ
    assert.match(w.m, /^.+\s*\([^()]*\)$/);
    used.add(h[at]);
  });
  assert.equal(used.size, info.r.length, `${r.root}: có chữ Hán không có từ nào`);
}
console.log('hanhan: OK');
