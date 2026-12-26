// Ngày theo giờ máy, dạng YYYY-MM-DD (cùng khoá với dailyStudyData, lastLoginDate trong Firestore)
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export const toDate = (ts) => (ts ? (ts.toDate ? ts.toDate() : new Date(ts)) : null);
