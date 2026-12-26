// Đăng nhập, quyền xem và các màn thông báo — chung cho trang giáo trình và trang bài học
import { useEffect, useState } from 'react';

export const INDEX = '../classes.html'; // danh sách giáo trình của học viên nằm trong mục lớp học
export const isAdmin = (user) => window.CurriculumAccess.isAdmin(user);

const loginBox = () => document.getElementById('authModal'); // hộp đăng nhập trong HTML, auth.js điều khiển
export const openLogin = () => { loginBox().style.display = 'flex'; };

// undefined = chưa biết, null = chưa đăng nhập. Chỉ đổi khi đổi người, không đổi khi làm mới phiên
export function useUser() {
  const [user, setUser] = useState(undefined);
  useEffect(() => window.auth.onAuthStateChanged((next) => {
    if (next) loginBox().style.display = 'none';
    setUser((old) => {
      if (old !== undefined && old?.uid === next?.uid) return old;
      window.CurriculumAccess.reset();
      return next;
    });
  }), []);
  return user;
}

export const Message = ({ icon, children, action }) => (
  <div className="cl-panel cl-empty"><div className="big">{icon}</div>{children}{action && <div className="cl-msg-act">{action}</div>}</div>
);

// Báo cho người xem vì sao không mở được. problem: { type: 'missing' | 'locked' | 'denied', back }
export function Problem({ problem: { type, back = INDEX }, what, user }) {
  const goBack = (label) => <a className="cl-btn" href={back}>{label}</a>;
  if (type === 'missing') return <Message icon="🔍" action={goBack('← Quay lại')}>{`Không tìm thấy ${what} này.`}</Message>;
  if (type === 'locked') return <Message icon="🔒" action={goBack('← Các bài được giao')}>Bài này chưa được giao cho lớp của bạn.</Message>;
  if (!user) return <Message icon="🔐" action={<button className="cl-btn pri" onClick={openLogin}>Đăng nhập</button>}>{`Bạn cần đăng nhập để xem ${what}.`}</Message>;
  return <Message icon="⛔" action={goBack('← Danh sách giáo trình')}>{`Tài khoản của bạn chưa được xem ${what} này.`}<br />Hãy liên hệ giáo viên.</Message>;
}

