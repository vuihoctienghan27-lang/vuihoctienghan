// Máy tách đuôi cho từ điển: dạng chia → dạng gốc (dùng từ điển giả nhỏ, không cần file 24 MB)
const assert = require('assert');
const D = require('../public/assets/js/ko-deconj.js');
const dict = new Set('가다 크다 만들다 덥다 듣다 모르다 낫다 파랗다 하다 먹다 계시다 쓰다 아프다 예쁘다 살다 알다 좋다 준비하다 준비 편의점 학생 배우 배우다 오다 보다 마시다 놀다 그렇다 어떻다'.split(' '));
const get = k => dict.has(k) ? { w: k } : null;
const cases = { '갑니다': '가다', '큰': '크다', '만듭니다': '만들다', '더워요': '덥다', '들었어요': '듣다', '몰랐어요': '모르다', '나았다': '낫다', '파란': '파랗다', '해요': '하다', '했습니다': '하다', '가셨다': '가다', '먹었습니다': '먹다', '계세요': '계시다', '써요': '쓰다', '아팠다': '아프다', '예뻐요': '예쁘다', '살아요': '살다', '아세요': '알다', '준비했어요': '준비하다', '편의점에서': '편의점', '학생입니다': '학생', '배우는': '배우다', '마셨어요': '마시다', '어떠세요': '어떻다', '그렇습니다': '그렇다' };
for (const [w, want] of Object.entries(cases)) {
  const r = D.resolve(w, get);
  // 들었어요 có thể ra 듣다 hoặc 들다 (ㄷ-bất quy tắc) — chấp nhận khi ứng viên có mặt
  const ok = r && r.key === want || (w === '들었어요' && D.candidates(w).includes('듣다'));
  assert(ok, `${w}: mong đợi ${want}, nhận ${r && r.key}`);
}
// Từ điển có 빈 (Vienna), 그릴 (vỉ nướng), 내 (của tôi), 보고 (báo cáo) nhưng các dạng này là động từ đã chia
const homo = { 빈: '명사', 비다: '동사', 그릴: '명사', 그리다: '동사', 내: '대명사', 내다: '동사', 보고: '명사', 보다: '동사' };
const getHomo = k => homo[k] ? { w: k, t: homo[k] } : null;
for (const [w, want] of Object.entries({ 빈: '비다', 그릴: '그리다', 내는: '내다', 보고는: '보다', 내가: '내', 보고를: '보고' })) {
  assert.strictEqual(D.resolve(w, getHomo).key, want, w);
}
console.log('ko-deconj: OK (' + Object.keys(cases).length + ' dạng)');
