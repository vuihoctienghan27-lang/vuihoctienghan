import { useEffect, useState } from 'react';
import { userDoc } from '../shared/firebase.js';
import { dayKey } from '../shared/dates.js';

// Người đang đăng nhập + hồ sơ Firestore (cập nhật trực tiếp). Chưa đăng nhập → về trang chủ.
export function useProfile() {
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null); // null = đang tải

  useEffect(() => window.auth.onAuthStateChanged((u) => {
    if (!u) { window.location.href = 'index.html'; return; }
    window.currentUserUid = u.uid; // weekly-report.js, badges.js… đọc biến này
    setUser(u);
  }), []);

  useEffect(() => {
    if (!user) return undefined;
    const ref = userDoc(user.uid);
    const joined = dayKey(new Date(user.metadata.creationTime));
    return ref.onSnapshot((doc) => {
      if (doc.exists) {
        const d = doc.data();
        if (!d.joinDate && !doc.metadata.fromCache) ref.set({ joinDate: joined }, { merge: true });
        setData(d);
      } else if (!doc.metadata.fromCache) {
        // Chỉ tạo hồ sơ mới khi máy chủ xác nhận là chưa có. Mất mạng cũng báo "không tồn tại",
        // tạo lúc đó sẽ ghi đè EXP và chuỗi ngày về 0 khi có mạng lại.
        ref.set({
          fullName: String(user.displayName || '').slice(0, 60),
          joinDate: joined,
          lastLoginDate: dayKey(),
          streakDays: 1,
          streakBonusDays: 1,
          bonusEXP: 0,
          totalStudyMinutes: 0,
          vocabLists: ['Đã lưu'],
        }, { merge: true });
      }
    }, (e) => console.warn('[MyPage] Không đọc được hồ sơ:', e && e.message));
  }, [user]);

  return { user, data };
}
