// Cổng vào trang giảng dạy: kiểm tra admin, tải bài giảng, nạp dữ liệu lần đầu
import { useEffect, useRef, useState } from 'react';
import { loadRoots, saveRoots } from './data.js';
import { validate } from './logic.js';
import Teach from './Teach.jsx';

const auth = () => window.firebase.auth();
const isAdmin = (user) => window.CurriculumAccess.isAdmin(user);
const why = (e) => (e?.code === 'permission-denied' ? 'Firestore chưa cho phép: cần deploy firestore.rules mới.' : e?.message || String(e));

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = chưa biết, null = chưa đăng nhập
  const [roots, setRoots] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => auth().onAuthStateChanged((next) => {
    setUser(next);
    if (isAdmin(next)) loadRoots().then(setRoots, (e) => { setError(why(e)); setRoots([]); });
    else setRoots(null);
  }), []);

  const login = () => auth().signInWithPopup(new window.firebase.auth.GoogleAuthProvider()).catch((e) => setError(e.message));
  // Mở được bài ngay cả khi chưa lưu được lên Firestore (mất mạng, chưa deploy rules)
  async function importFile(file) {
    let next;
    try { next = validate(JSON.parse(await file.text())); } catch (e) { setError(e instanceof SyntaxError ? 'File này không phải JSON.' : e.message); return; }
    setRoots(next); setError(''); setNote('Đang lưu dữ liệu…');
    try { await saveRoots(next); setNote('Đã lưu dữ liệu bài giảng.'); setTimeout(() => setNote(''), 4000); } catch (e) { setNote(`Đang dạy từ file, chưa lưu được. ${why(e)}`); }
  }

  if (!isAdmin(user)) {
    return (
      <Door title="Dạy Hán Hàn">
        <p role="status">{error || (user === undefined ? 'Đang kiểm tra đăng nhập…' : user ? `Tài khoản ${user.email} không có quyền mở trang này.` : 'Trang này chỉ dành cho giáo viên.')}</p>
        {user !== undefined && <button className="hh-btn main" onClick={login}>Đăng nhập bằng Google</button>}
      </Door>
    );
  }
  if (!roots) return <Door title="Dạy Hán Hàn"><p role="status">Đang tải bài giảng…</p></Door>;
  if (!roots.length) {
    return (
      <Door title="Nạp bài giảng">
        {error && <p className="hh-error" role="alert">{error}</p>}
        <p>Chọn file <b>tools/hanhan/teaching.json</b> trong thư mục dự án. Chỉ cần làm một lần.</p>
        <FileButton onFile={importFile} className="hh-btn main">Chọn file</FileButton>
      </Door>
    );
  }
  return <Teach roots={roots} note={note} closeNote={() => setNote('')} importButton={<FileButton onFile={importFile} className="hh-btn">Nạp lại dữ liệu</FileButton>} />;
}

const Door = ({ title, children }) => <main className="hh-door"><div><span className="hh-seal" lang="ko">한</span><h1>{title}</h1>{children}</div></main>;

function FileButton({ onFile, children, className }) {
  const input = useRef(null);
  return (
    <>
      <button className={className} onClick={() => input.current.click()}>{children}</button>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f); }} />
    </>
  );
}
