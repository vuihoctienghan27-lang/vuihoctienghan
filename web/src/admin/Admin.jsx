import { useEffect, useState } from 'react';
import { convertClass, createCurriculum, importCurriculum, loadCurricula, logout, openCurriculum } from './actions.jsx';
import Curriculum from './Curriculum.jsx';
import Lesson from './Lesson.jsx';
import { classesOf, LEVELS, totals } from './logic.js';
import { currentCur, get, useStore } from './store.js';

const ADMIN_EMAILS = ['nmhieu2526@gmail.com', 'vuihoctienghan27@gmail.com']; // phải khớp với isAdmin() trong firestore.rules
const isAdmin = (user) => ADMIN_EMAILS.includes(user?.email?.toLowerCase());
const auth = () => window.firebase.auth();

export default function Admin() {
  const [user, setUser] = useState(undefined); // undefined = chưa biết, null = chưa đăng nhập
  useEffect(() => auth().onAuthStateChanged((next) => { setUser(next); if (isAdmin(next)) loadCurricula(); }), []);
  useEffect(() => {
    const warn = (e) => { if (get().dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  return isAdmin(user) ? <Workspace email={user.email} /> : <Gate user={user} />;
}

function Gate({ user }) {
  const [error, setError] = useState('');
  const login = () => auth().signInWithPopup(new window.firebase.auth.GoogleAuthProvider()).catch((e) => setError(`❌ ${e.message}`));
  const message = user === undefined ? 'Đang kiểm tra đăng nhập…'
    : user ? `⛔ Tài khoản ${user.email} không có quyền soạn giáo trình.` : 'Đăng nhập bằng tài khoản giáo viên để soạn giáo trình.';
  return (
    <div id="authOverlay">
      <div className="auth-card">
        <div style={{ fontSize: '2.4em' }}>📚</div>
        <h1>Kho Giáo trình</h1>
        <p>{error || message}</p>
        {user !== undefined && <button className="btn primary" style={{ margin: '0 auto' }} onClick={login}>Đăng nhập bằng Google</button>}
      </div>
    </div>
  );
}

function Workspace({ email }) {
  const state = useStore();
  const cur = currentCur(state);
  return (
    <div id="app">
      <header className="top">
        <div className="brand">📚 Kho Giáo trình <span className="badge">Soạn thảo</span></div>
        <div className="spacer" />
        <span className="who">{email}</span>
        <a className="btn ghost sm" href="../classes.html">← Lớp học</a>
        <button className="btn sm" onClick={logout}>Đăng xuất</button>
      </header>
      <div className="layout">
        <aside className="panel" style={{ alignSelf: 'start' }}>
          <div className="panel-h"><h2>Giáo trình</h2><span className="badge">{state.curricula?.length || 0}</span></div>
          <ul className="cur-list"><Shelf {...state} /></ul>
          <div className="side-actions">
            <button className="btn primary" onClick={createCurriculum}>＋ Giáo trình mới</button>
            <button className="btn" onClick={convertClass}>⭐ Chuyển lớp 1:1 thành giáo trình</button>
            <button className="btn" onClick={importCurriculum}>⬆ Nhập từ file JSON</button>
          </div>
        </aside>
        <main className="panel">
          {!cur ? <Nothing deleted={state.notice === 'deleted'} />
            : state.lesson ? <Lesson key={state.lesson.id} cur={cur} {...state} /> : <Curriculum cur={cur} folders={state.folders} />}
        </main>
      </div>
    </div>
  );
}

const Nothing = ({ deleted }) => (
  <div className="empty"><div className="big">{deleted ? '🗑' : '📖'}</div><p>{deleted ? 'Đã xóa giáo trình.' : 'Chọn một giáo trình bên trái, hoặc tạo giáo trình mới.'}</p></div>
);

function Shelf({ curricula, folders, curId, loadError }) {
  const note = (text, style) => <li className="hint" style={{ padding: 10, ...style }}>{text}</li>;
  if (loadError) return note(<>Không tải được: {loadError}<br />Đã deploy firestore.rules mới chưa?</>, { color: 'var(--danger)' });
  if (!curricula) return note('Đang tải…');
  if (!curricula.length) return note('Chưa có giáo trình nào.');
  return curricula.map((c) => {
    const { lessons, words } = totals(c);
    return (
      <li key={c.id} className={`cur-item${c.id === curId ? ' active' : ''}`} onClick={() => openCurriculum(c.id)}>
        <span className="ic">{c.icon || '📘'}</span>
        <div style={{ minWidth: 0 }}>
          <div className="t">{c.title}</div>
          <div className="m">{`${LEVELS[c.level] || ''} · ${lessons} bài · ${words} từ`}</div>
          <div style={{ marginTop: 4 }}><ClassBadge n={classesOf(folders, c.id).length} /></div>
        </div>
      </li>
    );
  });
}
export const ClassBadge = ({ n }) => (n ? <span className="badge students">{`👥 ${n} lớp`}</span> : <span className="badge private">🔒 Chưa gán lớp</span>);
