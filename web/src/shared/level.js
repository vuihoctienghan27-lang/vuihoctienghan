// EXP và danh hiệu, dùng chung cho bảng xếp hạng và trang cá nhân
export function calcExp(data) {
  return Math.max(0, Math.floor((data.totalStudyMinutes || 0) / 10) * 5 + (data.bonusEXP || 0));
}

const LEVELS = [
  { name: 'Trạng Nguyên', icon: '👑', min: 3001, next: null },
  { name: 'Thượng Thư', icon: '📜', min: 1001, next: 3001 },
  { name: 'Tú Tài', icon: '🖋️', min: 401, next: 1001 },
  { name: 'Sĩ Tử', icon: '🕯️', min: 51, next: 401 },
  { name: 'Thường Dân', icon: '🌱', min: 0, next: 51 },
];

export const levelOf = (exp) => LEVELS.find((l) => exp >= l.min) || LEVELS.at(-1);
export const levelName = (exp) => { const l = levelOf(exp); return `${l.name} ${l.icon}`; };
