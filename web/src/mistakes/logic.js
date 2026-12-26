// Quy tắc của Sổ câu sai, không đụng tới giao diện → test được bằng Node.
// Dữ liệu do exam.js và classes/quizAttempt.js ghi vào users/{uid}/mistakes.

const SOURCES = {
  reading: { label: 'Đọc', icon: 'book', tone: 'blue' },
  listening: { label: 'Nghe', icon: 'headphones', tone: 'violet' },
  quiz: { label: 'Bài tập lớp', icon: 'pencil', tone: 'green' },
  writing: { label: 'Viết', icon: 'feather', tone: 'amber' },
};
export const FILTERS = ['all', 'reading', 'listening', 'quiz'];
export const REVIEW_LIMIT = 20;
const DAY = 86400000;

export const sourceOf = (m) => (m.source === 'quiz' ? 'quiz' : m.skill || 'reading');
export const sourceInfo = (s) => SOURCES[s] || { label: s, icon: 'exam', tone: 'slate' };
export const millis = (ts) => (ts && ts.toMillis ? ts.toMillis() : 0);

export function ago(time, now = Date.now()) {
  if (!time) return '';
  const days = Math.floor((now - time) / DAY);
  return days <= 0 ? 'hôm nay' : days === 1 ? 'hôm qua' : `${days} ngày trước`;
}

export function refLabel(m) {
  return [m.refName, m.qNum && `Câu ${m.qNum}`].filter(Boolean).join(' · ');
}

export function summary(all, now = Date.now()) {
  const mastered = all.filter((m) => m.mastered);
  return {
    need: all.length - mastered.length,
    mastered: mastered.length,
    week: mastered.filter((m) => millis(m.masteredAt) >= now - 7 * DAY).length,
    percent: all.length ? Math.round((mastered.length / all.length) * 100) : 0,
  };
}

export const inStatus = (all, status) => all.filter((m) => (status === 'need' ? !m.mastered : m.mastered));
export const inSource = (list, source) => (source === 'all' ? list : list.filter((m) => sourceOf(m) === source));

export function listFor(all, status, source) {
  return inSource(inStatus(all, status), source).sort((a, b) => millis(b.lastWrongAt) - millis(a.lastWrongAt));
}

// Thứ tự ôn: chưa có chuỗi đúng trước, sai nhiều trước, sai lâu nhất trước
export function reviewQueue(all, source) {
  return inSource(inStatus(all, 'need'), source)
    .sort((a, b) => (a.streak || 0) - (b.streak || 0)
      || (b.wrongCount || 0) - (a.wrongCount || 0)
      || millis(a.lastWrongAt) - millis(b.lastWrongAt))
    .slice(0, REVIEW_LIMIT);
}

// Đúng 2 lần liên tiếp là thuộc
export const willMaster = (m) => (m.streak || 0) + 1 >= 2;

export const answersOf = (m) => String(m.correctText || '').split('|');
export function isFillCorrect(m, text) {
  return answersOf(m).some((a) => a.trim().toLowerCase() === text.trim().toLowerCase());
}

// Trường cần cập nhật sau khi ôn 1 câu (FV = firebase.firestore.FieldValue)
export function reviewUpdate(m, ok, FV) {
  if (!ok) {
    return { streak: 0, wrongCount: FV.increment(1), lastWrongAt: FV.serverTimestamp(), lastReviewAt: FV.serverTimestamp() };
  }
  const update = { streak: (m.streak || 0) + 1, lastReviewAt: FV.serverTimestamp() };
  return willMaster(m) ? { ...update, mastered: true, masteredAt: FV.serverTimestamp() } : update;
}
