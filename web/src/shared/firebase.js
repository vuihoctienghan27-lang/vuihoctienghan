import { useEffect, useState } from 'react';

// Dùng lại Firebase mà auth.js (script thường, nạp trước) đã khởi tạo.
// Không khởi tạo lần hai: auth.js còn lo streak, email riêng tư và khoá nội dung.
export const db = () => window.db;
export const fieldValue = () => window.firebase.firestore.FieldValue;
export const userDoc = (uid) => db().collection('users').doc(uid);
// Email, ngày sinh: chỉ chủ tài khoản + admin đọc được (collection users đọc công khai)
export const privateDoc = (uid) => db().collection('user_private').doc(uid);

// uid của người đang đăng nhập; undefined = chưa biết, null = chưa đăng nhập
export function useUid() {
  const [uid, setUid] = useState(undefined);
  useEffect(() => window.auth.onAuthStateChanged((user) => setUid(user ? user.uid : null)), []);
  return uid;
}
