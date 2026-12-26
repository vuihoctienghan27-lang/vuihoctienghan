import { useEffect, useState } from 'react';
import { fieldValue, privateDoc, userDoc } from '../shared/firebase.js';
import { dayKey } from '../shared/dates.js';

// Ghi ngày sinh vào vùng riêng tư và xoá bản cũ trong hồ sơ công khai; extra = các trường khác của hồ sơ
export function saveProfile(user, dob, extra = {}) {
  const batch = window.db.batch();
  batch.set(privateDoc(user.uid), { email: user.email, dob, updatedAt: fieldValue().serverTimestamp() }, { merge: true });
  batch.set(userDoc(user.uid), { ...extra, dob: fieldValue().delete() }, { merge: true });
  return batch.commit();
}

// Người đang đăng nhập + hồ sơ Firestore (cập nhật trực tiếp). Chưa đăng nhập → về trang chủ.
export function useProfile() {
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null); // null = đang tải
  const [secret, setSecret] = useState(null); // user_private: null = đang tải, false = không đọc được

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

  useEffect(() => {
    if (!user) return undefined;
    return privateDoc(user.uid).onSnapshot((doc) => {
      if (doc.exists || !doc.metadata.fromCache) setSecret(doc.data() || {});
    }, (e) => { console.warn('[MyPage] Không đọc được ngày sinh:', e && e.message); setSecret(false); });
  }, [user]);

  // Hồ sơ cũ còn để ngày sinh ở chỗ công khai → chuyển đi (bản riêng tư, nếu có, là bản mới hơn)
  const oldDob = data?.dob;
  useEffect(() => {
    if (!user || !secret || oldDob === undefined) return;
    saveProfile(user, secret.dob ?? oldDob).catch((e) => console.warn('[MyPage] Chưa chuyển được ngày sinh:', e && e.message));
  }, [user, secret, oldDob]);

  return { user, data, dob: secret?.dob ?? oldDob ?? '', ready: !!data && secret !== null };
}
