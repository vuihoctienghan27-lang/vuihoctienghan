import { useEffect, useState } from 'react';
import Menu from '../vocab/Menu.jsx';
import { ask, confirmDelete, Dialog, fail, tell } from '../vocab/Dialog.jsx';
import { allows, changedAccess, RIGHTS, shortName, studentName, studentReport } from './logic.js';
import { readRemoved, readStudents, readWords, removeStudent, renameStudent, restoreStudent, saveAccess } from './data.js';

const LEVELS = [['⚪ Mới', '#f1f5f9', '#64748b'], ['🌸 Đang học', '#fee2e2', '#ef4444'], ['🔵 Đang ôn', '#dbeafe', '#2563eb'], ['🟢 Thành thạo', '#dcfce7', '#16a34a']];
const BARS = [[3, '#10b981'], [2, '#3b82f6'], [1, '#f43f5e'], [0, '#cbd5e1']];

async function load(id, lesson) {
  const [words, rows, removed] = await Promise.all([
    readWords(id, lesson), readStudents(id),
    readRemoved(id).catch((e) => { console.warn('[Lớp học] Không đọc được danh sách đã xoá:', e.message); return []; }),
  ]);
  return { words, removed, students: rows.map((r) => studentReport(r.student, words, r.progress)).sort((a, b) => b.percent - a.percent) };
}

// Học viên của lớp: tiến độ, quyền xem từng phần, đổi tên, tạm khoá, xoá và cho vào lại
export default function StudentsDialog({ folder, lesson, onClose }) {
  const [data, setData] = useState(null); // { words, students, removed } | { error }
  const [rightsOf, setRightsOf] = useState(null); // id học viên đang mở cửa sổ phân quyền
  const { id } = folder;
  useEffect(() => {
    let live = true;
    load(id, lesson).catch((error) => ({ error })).then((next) => { if (live) setData(next); });
    return () => { live = false; };
  }, [id, lesson]);

  const change = (uid, patch) => setData((d) => ({ ...d, students: d.students.map((s) => (s.id === uid ? { ...s, ...patch } : s)) }));
  const access = (student, key, on) => {
    const next = changedAccess(student.access, key, on);
    change(student.id, { access: next }); // hiện ngay; ghi lỗi thì trả lại như cũ
    saveAccess(id, student.id, next).catch((e) => { change(student.id, { access: student.access }); fail(e); });
  };
  const rename = async (student) => {
    const name = (await ask(`Tên hiển thị của ${student.email || studentName(student)}:`, studentName(student))).slice(0, 60);
    if (!name || name === studentName(student)) return;
    try { await renameStudent(id, student.id, name); change(student.id, { teacherName: name }); } catch (e) { fail(e); }
  };
  const move = async (work, message) => {
    try { await work(); setData(await load(id, lesson)); tell('success', message); } catch (e) { fail(e); }
  };
  const remove = async (student) => {
    const name = studentName(student);
    if (await confirmDelete(`Xóa ${name} khỏi lớp?`, 'Học viên mất quyền xem lớp ngay và không vào lại được bằng mã cũ. Tiến độ và bài đã nộp vẫn được giữ, bạn có thể cho vào lại ở cuối danh sách.')) move(() => removeStudent(id, student.id), `Đã xóa ${name} khỏi lớp`);
  };

  const menu = (s) => [
    { label: '🔐 Phân quyền', onSelect: () => setRightsOf(s.id) },
    { label: '✏️ Đổi tên', onSelect: () => rename(s) },
    { label: s.access?.locked ? '🔓 Mở khoá' : '🔒 Tạm khoá', onSelect: () => access(s, 'locked', !s.access?.locked) },
    { label: '🗑️ Xóa khỏi lớp', danger: true, onSelect: () => remove(s) },
  ];
  const editing = data?.students?.find((s) => s.id === rightsOf);

  return (
    <Dialog title="👥 Học viên: tiến độ và quyền hạn" width={750} onClose={onClose}>
      <p className="cl-note">{folder.name}{lesson && ` • 📖 ${shortName(folder, lesson)}`}{data?.students && ` • ${data.students.length} học viên`}</p>
      {!data && <p className="vb-loading">⏳ Đang tải...</p>}
      {data?.error && <p className="cl-note">Không tải được tiến độ: {data.error.message}</p>}
      {data?.students?.length === 0 && <p className="cl-note">Chưa có học viên nào trong lớp. Hãy gửi mã <b className="cl-code">{folder.keyCode}</b> cho học viên.</p>}
      {data?.students?.map((s) => <Student key={s.id} student={s} words={data.words} menu={menu(s)} />)}
      {data?.removed?.length > 0 && (
        <div className="cl-removed">
          <h4>Đã xóa khỏi lớp ({data.removed.length})</h4>
          {data.removed.map((s) => (
            <div key={s.id}>
              <span><b>{studentName(s)}</b> <small>{s.email}</small></span>
              <button className="btn-edit" onClick={() => move(() => restoreStudent(id, s.id), `Đã cho ${studentName(s)} vào lại lớp`)}>↩️ Cho vào lại</button>
            </div>
          ))}
        </div>
      )}
      {editing && <RightsDialog student={editing} onAccess={(key, on) => access(editing, key, on)} onClose={() => setRightsOf(null)} />}
    </Dialog>
  );
}

// Quyền xem từng phần, không tính lúc đang tạm khoá
const mayView = (student, part) => allows({ access: { ...student.access, locked: false } }, part);

function RightsDialog({ student, onAccess, onClose }) {
  return (
    <Dialog title={`🔐 Quyền của ${studentName(student)}`} onClose={onClose}>
      <p className="cl-note">Bỏ tích phần nào thì học viên không xem được phần đó. Thay đổi được lưu ngay.{student.access?.locked && ' Học viên đang bị tạm khoá, các quyền này có hiệu lực khi bạn mở khoá.'}</p>
      <div className="cl-rights">
        {RIGHTS.map(([key, label]) => <label key={key}><input type="checkbox" checked={mayView(student, key)} onChange={(e) => onAccess(key, e.target.checked)} />{label}</label>)}
      </div>
      <div className="vb-buttons"><button className="btn-create-list" onClick={onClose}>Xong</button></div>
    </Dialog>
  );
}

function Student({ student, words, menu }) {
  const [open, setOpen] = useState(false);
  const { counts, levels } = student;
  const name = studentName(student), locked = Boolean(student.access?.locked);
  const hidden = RIGHTS.filter(([key]) => !mayView(student, key));
  const seen = student.lastActiveAt?.toDate?.().toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) || 'Chưa hoạt động';
  return (
    <div className={`cl-student${locked ? ' is-locked' : ''}`}>
      <div className="cl-student-head">
        <span className="cl-avatar">{name[0].toUpperCase()}</span>
        <div><b>{name}</b><small>{student.email} • Học gần nhất: {seen}</small></div>
        <span className="cl-percent">{locked ? '🔒 Đang tạm khoá' : `🎯 ${student.percent}% Thành thạo`}</span>
        <Menu className="folder-dots-btn" label={`Tùy chọn cho ${name}`} items={menu}>⋮</Menu>
      </div>
      <div className="cl-progress">{words.length > 0 && BARS.map(([level, color]) => <i key={level} style={{ width: `${(counts[level] / words.length) * 100}%`, background: color }} />)}</div>
      <div className="cl-counts">
        <span>🟢 Thuộc: <b>{counts[3]}</b></span><span>🔵 Đang ôn: <b>{counts[2]}</b></span><span>🌸 Đang học: <b>{counts[1]}</b></span>
        <span>⚪ Chưa học: <b>{counts[0]}</b></span><span>Tổng: <b>{words.length} từ</b></span>
      </div>
      {hidden.length > 0 && <p className="cl-hidden">🚫 Không được xem: {hidden.map(([, label]) => label).join(', ')}</p>}
      <button className="btn-edit" aria-expanded={open} onClick={() => setOpen(!open)}>🔍 Tình trạng từng từ {open ? '▴' : '▾'}</button>
      {open && (
        <ul className="cl-words">
          {words.map((w, i) => { const [label, background, color] = LEVELS[levels[i]]; return <li key={w.id}><span><b>{w.word}</b> ({w.meaning})</span><em style={{ background, color }}>{label}</em></li>; })}
          {!words.length && <li>Chưa có từ vựng</li>}
        </ul>
      )}
    </div>
  );
}
