/* Đề đọc TOPIK I: bảng điểm trong exam.js phải khớp điểm in trên đề và cộng đủ 100.
   Chạy: node tests/reading-score.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const root = path.join(__dirname, '../public');
const src = fs.readFileSync(path.join(root, 'assets/js/exam.js'), 'utf8');
const three = JSON.parse(src.match(/TOPIK_I_READING_3PT = (\[[^\]]+\])/)[1]);
const score = (q) => (three.includes(q) ? 3 : 2);

let total = 0;
for (let q = 31; q <= 70; q++) total += score(q);
assert.equal(total, 100, 'tổng điểm đọc TOPIK I');

const dir = path.join(root, 'reading/topik_i');
const files = fs.readdirSync(dir).filter((f) => /^topik\d+\.html$/.test(f));
let labels = 0;
files.forEach((f) => {
  const text = fs.readFileSync(path.join(dir, f), 'utf8')
    .replace(/<(script|style)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, '')
    .replace(/<div[^>]*class="[^"]*explanation-content[\s\S]*?(?=<div class="question-block|<div class="instruction|$)/g, '')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const check = (q, pt) => { labels++; assert.equal(score(q), pt, `${f} câu ${q}: đề in ${pt} điểm`); };
  for (const m of text.matchAll(/\[\s*(\d+)\s*[~～-]\s*(\d+)\s*\][^[]{0,90}?\(각\s*(\d)점/g)) {
    for (let q = +m[1]; q <= +m[2]; q++) check(q, +m[3]);
  }
  for (const m of text.matchAll(/(?<!\d)(\d\d)\.\s{0,4}[^()]{0,60}?\((\d)점\)/g)) check(+m[1], +m[2]);
});
assert.equal(files.length, 12);
assert.ok(labels > 250, `chỉ đọc được ${labels} nhãn điểm`);
console.log(`reading-score: OK (${files.length} đề, ${labels} nhãn điểm)`);
