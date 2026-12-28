import { useEffect, useRef, useState } from 'react';
import Menu from '../vocab/Menu.jsx';
import { fail, tell } from '../vocab/Dialog.jsx';
import { cleanName, dueStatus, dueText, lessonPath, lessonsIn, looseLessons, shortName, stageOf, stagesOf, upcoming } from './logic.js';
import * as data from './data.js';
import { go, isTeacher, useDeadlines, useFolders, useUser, useView, useWordCounts } from './useClasses.js';
import DueStrip from './DueStrip.jsx';
import { KeyButton, NotesButton } from './Floating.jsx';
import Lesson from './Lesson.jsx';
import { ClassDialog, CodeDialog, copyCode, JoinDialog, LessonDialog, NameDialog, TransferDialog } from './dialogs.jsx';
import StudentsDialog from './Students.jsx';

const done = (text) => tell('success', text);

async function confirm(titleText, text, confirmButtonText) {
  const { isConfirmed } = await window.Swal.fire({ titleText, text, icon: 'warning', showCancelButton: true, cancelButtonText: 'Hủy', confirmButtonText, confirmButtonColor: '#ef4444' });
  return isConfirmed;
}
// Việc chạy ngay sau khi xác nhận, có thể lâu với lớp nhiều từ
async function run(work, message) {
  window.Swal.fire({ titleText: 'Đang xử lý...', allowOutsideClick: false, didOpen: () => window.Swal.showLoading() });
  try { await work(); done(message); } catch (e) { fail(e); }
}

export default function Classes() {
  const user = useUser();
  const teacher = isTeacher(user);
  const folders = useFolders(user);
  const view = useView();
  const [Open, setOpen] = useState(null); // hộp thoại đang mở: hàm (onClose) → JSX
  const show = (render) => setOpen(() => render);
  const folder = folders?.find((f) => f.id === view.folderId && !f.access?.locked); // chưa có (vừa nhập mã, lớp đã xoá, bị tạm khoá) thì vẫn hiện danh sách lớp
  const openId = folder?.id;
  const lesson = folder?.lessons?.includes(view.lesson) ? view.lesson : ''; // bài đã đổi tên hoặc xoá thì mở lớp
  const deadlines = useDeadlines(folders, user, openId, Boolean(lesson));

  useEffect(() => { if (user === null) window.location.href = 'index.html'; }, [user]);
  // curriculum-sync.js (nhập, đồng bộ giáo trình) đọc các biến này và gọi openSharedFolder sau khi tạo lớp
  useEffect(() => {
    window.currentUserUid = user?.uid || null;
    window.isTeacherAdmin = () => teacher;
    window.currentSharedFolderId = openId || null;
    window.currentSharedLesson = lesson || null;
    window.openSharedFolder = (id) => { if (id !== openId) go({ folderId: id }); };
    if (teacher) window.LessonAnnotate?.mount({ fab: false });
  }, [user, teacher, openId, lesson]);

  const join = () => show((onClose) => <JoinDialog user={user} onClose={onClose} onJoined={(found) => { if (!teacher) go({ folderId: found.id }); }} />);

  return (
    <div className="wrapper">
      {!folder && <header className="cl-head"><h1>🎓 Giáo trình</h1><p>Các lớp học và bài học giáo viên giao cho bạn.</p></header>}
      {folders && !folder && !teacher && <DueStrip items={upcoming(folders, deadlines, Date.now())} onOpen={go} />}
      {!folders && <p className="vb-loading">⏳ Đang tải lớp học...</p>}
      {folders && !folder && <Home {...{ user, teacher, folders, show, join }} />}
      {lesson && <Lesson key={`${openId}/${lesson}`} {...{ folder, lesson, user, teacher, view, show }} />}
      {folder && !lesson && <Folder key={folder.id} {...{ folder, folders, teacher, view, show }} deadlines={deadlines[folder.id] || {}} />}
      {!folder && <KeyButton onClick={join} />}
      <NotesButton folder={folder || folders?.[0]} lesson={lesson} low={Boolean(folder)} />
      {Open && Open(() => setOpen(null))}
    </div>
  );
}

// Kệ sách Seoul, Tổng hợp, Yonsei (seoul-shelf.js, tonghop-shelf.js, yonsei-shelf.js) tự vẽ vào phía trước phần tử mốc
function Shelves({ uid }) {
  const anchor = useRef(null);
  useEffect(() => {
    window.SeoulShelf?.mount(anchor.current);
    window.TonghopShelf?.mount(anchor.current);
    window.YonseiShelf?.mount(anchor.current);
  }, [uid]);
  return <div><div ref={anchor} /></div>;
}

function Home({ user, teacher, folders, show, join }) {
  if (!teacher && !folders.length) {
    return (
      <div className="cl-empty">
        <div className="cl-big">🎓</div><b>Bạn chưa tham gia lớp nào</b><p>Nhập mã Key Code giáo viên gửi để mở bài học của lớp.</p>
        <button className="btn-create-list cl-amber" onClick={join}>🔑 Nhập mã lớp</button>
      </div>
    );
  }
  const create = () => show((onClose) => <ClassDialog title="🔑 Tạo Thư mục Giảng dạy 1:1" action="Tạo thư mục" onClose={onClose}
    note="Mỗi thư mục có 1 mã riêng, học viên chỉ cần nhập mã này là thấy bài học."
    onSave={async (name, code) => { await data.createFolder(user.uid, name, code); tell('success', 'Tạo thành công!', `Mã Key Code: ${code}`); }} />);
  return (
    <>
      <Shelves uid={user.uid} />
      <div className="shared-section-header">
        <h3 className="shared-section-title">🎓 {teacher ? 'Thư mục Giảng dạy 1:1' : 'Thư mục Lớp học'} ({folders.length})</h3>
        <div className="cl-tools">
          {teacher ? (
            <>
              <a className="btn-edit cl-indigo" href="lesson/admin.html">📚 Kho giáo trình</a>
              <button className="btn-create-list vb-books" onClick={() => window.CurriculumSync.createClassDialog()}>+ Lớp từ giáo trình</button>
              <button className="btn-create-list cl-amber" onClick={create}>+ Tạo Thư mục 1:1</button>
            </>
          ) : <button className="btn-create-list cl-amber" onClick={join}>+ Nhập mã mới</button>}
        </div>
      </div>
      {!folders.length && <div className="cl-empty">Chưa có Thư mục 1:1 nào. Bấm <b>"+ Tạo Thư mục 1:1"</b> để cấp mã cho học viên!</div>}
      <div className="list-grid cl-grid">{folders.map((f) => <FolderCard key={f.id} {...{ folder: f, user, teacher, show }} />)}</div>
    </>
  );
}

function FolderCard({ folder, user, teacher, show }) {
  const students = () => show((onClose) => <StudentsDialog folder={folder} onClose={onClose} />);
  const items = teacher ? [
    { label: '👥 Quản lý học viên', onSelect: students },
    { label: '📋 Tạo bản sao (Clone)', onSelect: () => show((onClose) => <ClassDialog title="📋 Nhân bản Thư mục 1:1" action="Tạo bản sao" onClose={onClose}
      name={`${folder.name} (Bản sao)`} code={`${(folder.keyCode || 'CLASS').slice(0, 10)}-${Math.floor(100 + Math.random() * 900)}`}
      note="Chép toàn bộ giai đoạn, bài học, từ vựng, ngữ pháp và bài tập sang thư mục mới. Học viên cũ không bị ảnh hưởng."
      onSave={async (name, code) => { await data.cloneFolder(user.uid, folder, name, code); tell('success', 'Nhân bản thành công!', `Mã Key Code mới: ${code}`); }} />) },
    { label: 'Đổi tên', onSelect: () => show((onClose) => <NameDialog title="Đổi tên Thư mục" label="Tên thư mục" value={folder.name} onClose={onClose} onSave={async (name) => { await data.renameFolder(folder.id, name); done('Đã đổi tên thư mục!'); }} />) },
    { label: 'Đổi mã Key Code', onSelect: () => show((onClose) => <CodeDialog folder={folder} onClose={onClose} onSave={async (code) => { await data.changeCode(folder.id, code); tell('success', 'Đã đổi mã!', `Mã mới: ${code}`); }} />) },
    { label: 'Xóa thư mục', danger: true, onSelect: async () => {
      if (await confirm('⚠️ Xóa Thư mục Giảng dạy?', `Xóa "${folder.name}" cùng toàn bộ bài học, từ vựng, ngữ pháp và bài tập bên trong? Học viên cũng không xem được nữa.`, 'Xóa vĩnh viễn')) run(() => data.deleteFolder(folder.id), 'Đã xóa thư mục');
    } },
  ] : [{ label: 'Rời khỏi thư mục', danger: true, onSelect: async () => {
    if (await confirm('Rời khỏi Thư mục này?', `Bỏ "${folder.name}" khỏi danh sách của bạn? Bạn có thể nhập lại Key Code bất cứ lúc nào để học lại.`, 'Rời khỏi')) run(() => data.leaveFolder(user.uid, folder.id), 'Đã rời thư mục');
  } }];
  if (folder.access?.locked) {
    return (
      <div className="list-card cl-card is-locked">
        <div className="cl-info"><div className="list-title">🔒 {folder.name}</div><div className="list-count">Giáo viên đang tạm khoá lớp này với bạn.</div></div>
        <Menu className="folder-dots-btn" label={`Tùy chọn cho ${folder.name}`} items={items}>⋮</Menu>
      </div>
    );
  }
  return (
    <div className="list-card cl-card" style={{ borderLeft: `4px solid ${teacher ? '#f59e0b' : '#10b981'}` }}>
      <button className="cl-book" aria-label={`Sổ tay nháp của ${folder.name}`} onClick={() => openNotes(folder)}>📖</button>
      <div className="cl-info">
        <button className="cl-open list-title" onClick={() => go({ folderId: folder.id })}>🔑 {folder.name}</button>
        <div className="list-count cl-meta">
          <span>{(folder.lessons || []).length} bài học</span>
          {teacher ? (
            <>
              <button className="shared-badge-code" title="Bấm để copy mã gửi học viên" onClick={() => copyCode(folder.keyCode)}>Mã: {folder.keyCode} 📋</button>
              <button className="btn-edit cl-blue" onClick={students}>👥 Học viên</button>
            </>
          ) : <span className="shared-badge-teacher">Giáo viên chia sẻ</span>}
        </div>
      </div>
      <Menu className="folder-dots-btn" label={`Tùy chọn cho ${folder.name}`} items={items}>⋮</Menu>
    </div>
  );
}

function Folder({ folder, folders, teacher, view, show, deadlines }) {
  const { id } = folder;
  const stages = stagesOf(folder);
  const stage = stages.includes(view.stage) ? view.stage : '';
  const inStages = !stage && view.tab === 'stages';
  const counts = useWordCounts(folder);
  const back = () => go(stage ? { folderId: id } : {});
  const links = Object.keys(folder.curLinks || {}).length;

  const newLesson = () => show((onClose) => <LessonDialog folder={folder} stage={stage} onClose={onClose} onSave={async (lesson) => {
    await data.addLesson(id, lesson);
    done('Đã tạo bài học!');
    if (inStages) go({ folderId: id, ...(lesson.includes('/') ? { stage: lesson.split('/')[0] } : { tab: 'lessons' }) }); // để thấy ngay bài vừa tạo
  }} />);
  const newStage = () => show((onClose) => <NameDialog title="📁 Tạo Giai đoạn mới" label="Tên giai đoạn / thư mục con" action="Tạo" clean={cleanName} placeholder="Ví dụ: Giai đoạn 1 - Sơ cấp, Luyện đề..." onClose={onClose}
    onSave={async (name) => { await data.addStage(id, name); done('Đã tạo giai đoạn!'); go({ folderId: id, stage: name }); }} />);

  const lessons = stage ? lessonsIn(folder, stage) : looseLessons(folder);
  const lessonGrid = lessons.map((l) => <LessonCard key={l} {...{ folder, folders, lesson: l, teacher, show }} count={counts && (counts[l] || 0)} counting={counts === undefined} due={deadlines[l]} />);
  return (
    <section>
      <h3 className="vb-title">📁 {folder.name}{stage && <span className="cl-stage"> ▸ 📂 {stage}</span>}{' '}
        {teacher ? <button className="shared-badge-code" title="Bấm để copy mã gửi học viên" onClick={() => copyCode(folder.keyCode)}>🔑 Mã: {folder.keyCode} 📋</button> : <span className="shared-badge-teacher">🎓 Lớp học</span>}
      </h3>
      <div className="vb-bar">
        <button className="btn-edit" onClick={back}>← Quay Lại</button>
        <button className="btn-edit vb-notes" onClick={() => openNotes(folder)}>📖 Sổ tay nháp</button>
        {teacher ? (
          <div className="cl-tools vb-end">
            <button className="btn-create-list cl-amber" onClick={newLesson}>+ Tạo Bài học</button>
            {!stage && <button className="btn-create-list cl-sky" onClick={newStage}>📁 + Tạo Giai đoạn</button>}
            <button className="btn-edit cl-blue" onClick={() => show((onClose) => <StudentsDialog folder={folder} onClose={onClose} />)}>👥 Quản lý học viên</button>
            <button className="btn-edit cl-orange" onClick={() => window.WeeklyReport.openTeacherReport(id, folder.name)}>📈 Báo cáo tuần</button>
            <button className="btn-edit cl-indigo" onClick={() => window.CurriculumSync.openHub(id)}>{links ? `📚 Giáo trình (${links})` : '📚 Nhập từ giáo trình'}</button>
          </div>
        ) : <span className="vb-end cl-muted">Giáo viên: {folder.ownerEmail || 'Admin'}</span>}
      </div>
      {!stage && (
        <div className="cl-tabs">
          <button className={`tab-btn-flat${inStages ? ' active' : ''}`} onClick={() => go({ folderId: id }, true)}>📁 Thư mục ({stages.length})</button>
          <button className={`tab-btn-flat${inStages ? '' : ' active'}`} onClick={() => go({ folderId: id, tab: 'lessons' }, true)}>📖 Bài học ({looseLessons(folder).length})</button>
        </div>
      )}
      <h3 className="vb-count">{stage ? `📂 ${stage} (${lessons.length} bài học)` : inStages ? `Danh sách Thư mục con / Giai đoạn (${stages.length})` : `Danh sách Bài học độc lập (${lessons.length} bài)`}</h3>
      <div className="v-grid-2col">{inStages ? stages.map((s) => <StageCard key={s} {...{ folder, stage: s, teacher, show }} />) : lessonGrid}</div>
      {inStages && !stages.length && <Empty icon="📂" title="Chưa có Thư mục con nào">Bài học không thuộc giai đoạn nào nằm ở tab <b>"📖 Bài học ({lessons.length})"</b> bên cạnh.</Empty>}
      {!inStages && !lessons.length && <Empty icon="📖" title={stage ? 'Giai đoạn này chưa có bài học' : 'Chưa có bài học độc lập nào'}>{!stage && stages.length > 0 && <>Bài học đang nằm trong tab <b>"📁 Thư mục ({stages.length})"</b>.</>}</Empty>}
    </section>
  );
}
const Empty = ({ icon, title, children }) => <div className="cl-empty"><div className="cl-big">{icon}</div><b>{title}</b><p>{children}</p></div>;

function StageCard({ folder, stage, teacher, show }) {
  const count = lessonsIn(folder, stage).length;
  const items = [
    { label: 'Đổi tên giai đoạn', onSelect: () => show((onClose) => <NameDialog title="Đổi tên Giai đoạn" label="Tên giai đoạn" value={stage} clean={cleanName} onClose={onClose} onSave={async (name) => { await data.renameStage(folder.id, stage, name); done('Đã đổi tên giai đoạn!'); }} />) },
    { label: 'Xóa giai đoạn', danger: true, onSelect: async () => {
      if (await confirm('Xóa Giai đoạn?', `Xóa "${stage}" cùng ${count} bài học bên trong (từ vựng, ngữ pháp, bài tập)?`, 'Xóa hết')) run(() => data.deleteStage(folder.id, stage), 'Đã xóa giai đoạn');
    } },
  ];
  return (
    <div className="list-card cl-stage-card">
      <div className="cl-info">
        <button className="cl-open list-title" onClick={() => go({ folderId: folder.id, stage })}>📂 {stage}</button>
        <div className="list-count">{count} bài học — 📁 Thư mục con</div>
      </div>
      {teacher && <Menu className="folder-dots-btn" label={`Tùy chọn cho ${stage}`} items={items}>⋮</Menu>}
    </div>
  );
}

function LessonCard({ folder, folders, lesson, teacher, show, count, counting, due }) {
  const { id } = folder;
  const name = shortName(folder, lesson);
  const status = due && (teacher ? { tone: 'normal', text: `📅 Hạn ${dueText(due.due)}` } : dueStatus(due, Date.now()));
  const transfer = (move) => () => show((onClose) => <TransferDialog {...{ folders, folder, lesson, move }} onClose={onClose} onSave={async (toId, stage, to) => {
    await (move ? data.moveLesson : data.copyLesson)(id, toId, lesson, to);
    done(move ? 'Đã di chuyển bài học!' : 'Đã sao chép bài học!');
    if (toId === id) go({ folderId: id, stage, tab: 'lessons' }); // cùng lớp thì mở chỗ mới để thấy bài
  }} />);
  const items = [
    { label: 'Đổi tên', onSelect: () => show((onClose) => <NameDialog title="Đổi tên Bài học" label="Tên bài học" value={name} clean={cleanName} onClose={onClose}
      onSave={async (next) => { await data.renameLesson(id, lesson, lessonPath(stageOf(folder, lesson), next)); done('Đã đổi tên bài học!'); }} />) },
    { label: '📋 Sao chép bài học', onSelect: transfer(false) },
    { label: '📦 Di chuyển bài học', onSelect: transfer(true) },
    { label: 'Xóa', danger: true, onSelect: async () => {
      if (await confirm('⚠️ Xóa Bài học?', `Xóa "${name}" cùng từ vựng, ngữ pháp và bài tập bên trong?`, 'Xóa')) run(() => data.deleteLesson(id, lesson), 'Đã xóa bài học');
    } },
  ];
  return (
    <div className="list-card">
      <div className="cl-info">
        <button className="cl-open list-title" onClick={() => go({ folderId: id, lesson })}>📖 {name}</button>
        <div className="list-count">{counting ? '... thuật ngữ — 🎓 Lớp học' : count === null ? '🎓 Bài học' : `${count} thuật ngữ — 🎓 Lớp học`}</div>
        {status && <span className={`dl-chip dl-${status.tone}`}>{status.text}</span>}
      </div>
      {teacher && <Menu className="folder-dots-btn" label={`Tùy chọn cho ${name}`} items={items}>⋮</Menu>}
    </div>
  );
}
