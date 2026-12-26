import { useState } from 'react';
import { userDoc } from '../shared/firebase.js';
import { formatDob } from './logic.js';
import { saveProfile } from './useProfile.js';

const PURPOSES = ['Du học', 'Công việc', 'Sở thích / Du lịch', 'Khác'];
const DURATIONS = ['Mới bắt đầu', 'Dưới 6 tháng', '6 tháng - 1 năm', 'Trên 1 năm', 'Trên 2 năm'];

export default function Profile({ user, data }) {
  const [editing, setEditing] = useState(false);
  // Chưa có tên → buộc điền hồ sơ trước
  if (editing || !data.fullName) {
    return <ProfileForm user={user} data={data} onDone={() => setEditing(false)} onCancel={data.fullName ? () => setEditing(false) : null} />;
  }
  return (
    <>
      <div className="section-title">Hồ sơ của bạn</div>
      <Row label="Email đăng nhập" value={user.email} color="#3b82f6" />
      <Row label="Họ và tên" value={data.fullName} />
      <Row label="Ngày sinh" value={formatDob(data.dob)} />
      <Row label="Mục đích học" value={data.studyPurpose || '—'} />
      <Row label="Thời gian đã học" value={data.studyDuration || '—'} />
      <div className="btn-action-group">
        <button className="btn-edit" onClick={() => setEditing(true)}>Sửa thông tin</button>
        <button className="btn-logout" onClick={() => window.auth.signOut().then(() => { window.location.href = 'index.html'; })}>Đăng xuất</button>
      </div>
    </>
  );
}

function Row({ label, value, color }) {
  return <div className="info-row"><div className="info-lbl">{label}</div><div className="info-val" style={color && { color }}>{value}</div></div>;
}

function ProfileForm({ user, data, onDone, onCancel }) {
  const [form, setForm] = useState({
    fullName: data.fullName || '', dob: data.dob || '', studyPurpose: data.studyPurpose || '', studyDuration: data.studyDuration || '',
  });
  const [error, setError] = useState('');
  const field = (name) => ({ id: name, className: 'form-control', value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  const save = async (e) => {
    e.preventDefault();
    const fullName = form.fullName.trim();
    if (!fullName) { setError('Vui lòng nhập Họ và tên!'); return; }
    setError('');
    try {
      const { dob, ...rest } = form;
      // Ngày sinh không đổi thì không đụng tới: lúc mở form có thể chưa đọc được bản riêng tư
      if (dob !== (data.dob || '')) await saveProfile(user, dob, { ...rest, fullName });
      else await userDoc(user.uid).set({ ...rest, fullName }, { merge: true });
      onDone();
      window.Swal?.fire({ icon: 'success', title: 'Thành công', text: 'Lưu thông tin thành công!', confirmButtonColor: '#2563eb' });
    } catch (err) {
      console.warn('[MyPage] Không lưu được hồ sơ:', err);
      setError('Không lưu được. Vui lòng kiểm tra mạng rồi thử lại.');
    }
  };

  return (
    <form onSubmit={save}>
      <div className="section-title">Cập nhật hồ sơ</div>
      <div className="form-group"><label htmlFor="email">Email đăng nhập</label><input id="email" type="email" className="form-control" value={user.email || ''} disabled /></div>
      {/* firestore.rules giới hạn tên 60 ký tự */}
      <div className="form-group"><label htmlFor="fullName">Họ và tên</label><input type="text" maxLength={60} placeholder="Nhập họ và tên..." {...field('fullName')} /></div>
      <div className="form-group"><label htmlFor="dob">Ngày sinh</label><input type="date" {...field('dob')} /></div>
      <div className="form-group"><label htmlFor="studyPurpose">Mục đích học tiếng Hàn</label><Select first="-- Chọn mục đích --" options={PURPOSES} {...field('studyPurpose')} /></div>
      <div className="form-group"><label htmlFor="studyDuration">Thời gian đã học</label><Select first="-- Chọn thời gian --" options={DURATIONS} {...field('studyDuration')} /></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="btn-save">LƯU THÔNG TIN</button>
        {onCancel && <button type="button" className="btn-edit" onClick={onCancel}>Hủy</button>}
      </div>
    </form>
  );
}

function Select({ first, options, ...props }) {
  return <select {...props}><option value="">{first}</option>{options.map((o) => <option key={o}>{o}</option>)}</select>;
}
