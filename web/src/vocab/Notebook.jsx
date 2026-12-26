import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import AddWord from './AddWord.jsx';
import Menu from './Menu.jsx';
import StudyFab from './StudyFab.jsx';
import StudyHub from './StudyHub.jsx';
import WordGrid from './WordGrid.jsx';
import { ask, confirmDelete, fail, tell } from './Dialog.jsx';
import { BulkDialog, folderOption, lessonOption, MoveDialog, NewLessonDialog } from './dialogs.jsx';
import { enrich, enrichOffline } from './lexicon.js';
import {
  cleanName, DAILY, dailyLessons, dailyWords, entriesOf, folderOf, freeId, HOME, isDaily, lessonName, lessons,
  MARKER, markerId, moveFolder, moveLesson, realWords, removeWhere, reorder, wordId,
} from './logic.js';
import DueStrip from '../classes/DueStrip.jsx';
import { KeyButton, NotesButton } from '../classes/Floating.jsx';
import { JoinDialog } from '../classes/dialogs.jsx';
import { openNotes } from '../classes/links.js';
import { upcoming } from '../classes/logic.js';
import { isTeacher, useDeadlines, useFolders, useUser } from '../classes/useClasses.js';
import { addLists, commit, removeLists, syncDaily, useNotebook } from './useNotebook.js';

const startTab = new URLSearchParams(window.location.search).get('tab') === 'folders' ? 'folders' : 'all';
const atHome = (tab) => ({ tab, folder: null, lesson: null });

const openClass = (id) => { window.location.href = `classes.html?f=${encodeURIComponent(id)}`; };

export default function Notebook() {
  const { uid, docs, words, lists, folders } = useNotebook();
  const [view, setView] = useState(atHome(startTab)); // folder/lesson: đang mở thư mục nào, bài nào
  const [filter, setFilter] = useState(null);
  const [dialog, setDialog] = useState(null);
  const user = useUser();
  const teacher = isTeacher(user);
  const classes = useFolders(user); // các lớp học 1:1, null = đang tải
  const deadlines = useDeadlines(classes, user);
  useEffect(() => { if (teacher) window.LessonAnnotate?.mount({ fab: false }); }, [teacher]); // thanh vẽ chú thích trong Sổ tay nháp

  const all = useMemo(() => realWords(words || []), [words]);
  const days = useMemo(() => dailyLessons(window.getDailyVocab), []);
  const daily = isDaily(view.lesson || '');
  // Các từ của màn hình đang mở: một bài, một thư mục, hoặc cả sổ
  const scope = useMemo(() => {
    if (daily) return dailyWords(days.find((d) => d.path === view.lesson), all);
    if (view.lesson) return all.filter((w) => w.listName === view.lesson);
    return view.folder ? all.filter((w) => folderOf(w.listName) === view.folder) : all;
  }, [all, days, daily, view]);

  const go = (next) => { setView(next); setFilter(null); };
  const openFolder = (folder) => go({ tab: 'folders', folder, lesson: null });
  const back = () => go(view.lesson && view.folder ? { ...view, lesson: null } : atHome(view.tab));

  // vocab-game.js và srs.js đọc trạng thái màn hình qua các biến toàn cục này
  useLayoutEffect(() => {
    window.currentStudyList = scope;
    window.activeStatusFilter = filter;
    window.currentListView = view.lesson;
    window.currentFolderName = view.folder;
    window.SRS?.renderStudyHub();
  }, [scope, filter, view]);
  useEffect(() => {
    // curriculum-personal.js mở thư mục vừa thêm; phần lớp học nằm ở trang riêng
    window.switchVocabTab = (tab) => go(atHome(tab));
    window.openFolder = openFolder;
    window.openSharedFolder = openClass;
  });

  const run = async (work, done) => {
    try { await work(); setDialog(null); if (done) tell('success', 'Thành công', done); } catch (e) { fail(e); }
  };
  const close = () => setDialog(null);
  const taken = (path) => lessons(lists, words).some((l) => l.path === path);
  // Tên bài/thư mục có thể nằm trong vocabLists: thêm tên mới trước, bỏ tên cũ sau cùng, lỡ đứt mạng giữa chừng cũng không mất thư mục
  const rename = async (ops, oldNames, newNames) => {
    await addLists(uid, newNames);
    await commit(uid, ops);
    await removeLists(uid, oldNames);
  };

  const createFolder = async () => {
    const name = cleanName(await ask('Tạo Thư mục mới', '', 'Tạo'));
    if (!name) return;
    if (folders.includes(name)) { tell('error', 'Lỗi', 'Tên thư mục đã tồn tại!'); return; }
    run(() => addLists(uid, [name]), `Đã tạo thư mục "${name}"!`);
  };
  const renameFolder = async (old) => {
    const name = cleanName(await ask('Đổi tên Thư mục', old));
    if (!name || name === old) return;
    if (folders.includes(name)) { tell('error', 'Lỗi', 'Tên đã tồn tại!'); return; }
    const names = entriesOf(lists, old);
    run(() => rename(moveFolder(words, old, name), names, [name, ...names.filter((n) => n !== old).map((n) => `${name}/${lessonName(n)}`)]), 'Đã đổi tên thư mục!');
  };
  const deleteFolder = async (folder) => {
    if (!await confirmDelete('⚠️ Xóa Thư mục?', `"${folder}" và tất cả Bài học, từ vựng bên trong sẽ bị xóa!`)) return;
    run(async () => {
      await commit(uid, removeWhere(words, (w) => folderOf(w.listName) === folder));
      await removeLists(uid, entriesOf(lists, folder));
    }, 'Thư mục đã bị xóa.');
  };

  const createLesson = async (path) => {
    if (taken(path)) throw new Error('Bài học này đã tồn tại!');
    const data = { word: MARKER, meaning: '', listName: path, status: 0, order: -1 };
    await commit(uid, [{ type: 'set', id: freeId(markerId(path), path, words), data, stamp: true }]);
    close();
    tell('success', 'Thành công', `Đã tạo Bài học "${lessonName(path)}"!`);
  };
  const relocate = async (from, to, done) => {
    if (taken(to)) throw new Error('Đã có bài học cùng tên ở đó!');
    const listed = lists.includes(from);
    await rename(moveLesson(words, from, to), listed ? [from] : [], listed ? [to] : []);
    close();
    tell('success', 'Thành công', done);
  };
  const renameLesson = async (path) => {
    const name = cleanName(await ask('Đổi tên Bài học', lessonName(path)));
    if (name && name !== lessonName(path)) relocate(path, `${folderOf(path)}/${name}`, 'Đã đổi tên!').catch(fail);
  };
  const deleteLesson = async (path) => {
    if (!await confirmDelete('⚠️ Xóa Bài học?', `"${path}" và tất cả từ bên trong sẽ bị xóa!`)) return;
    run(async () => {
      await commit(uid, removeWhere(words, (w) => w.listName === path));
      if (lists.includes(path)) await removeLists(uid, [path]);
    }, 'Bài học đã bị xóa.');
  };
  const lessonMenu = (path) => [
    { label: 'Đổi tên', onSelect: () => renameLesson(path) },
    { label: 'Chuyển thư mục', onSelect: () => setDialog({ type: 'moveLesson', path }) },
    { label: 'Xóa', danger: true, onSelect: () => deleteLesson(path) },
  ];

  // Từ đã có trong bài → chỉ cập nhật nghĩa và ví dụ, giữ mức ghi nhớ
  const wordOp = (path, word, meaning, extra, order) => {
    const old = words.find((w) => w.listName === path && w.word === word);
    const data = { word, meaning, listName: path, ...extra, ...(!old && { status: 0, order }) };
    return { type: 'set', id: old?.id || freeId(wordId(path, word), path, words), data, stamp: !old };
  };
  const nextOrder = scope.reduce((max, w) => Math.max(max, w.order + 1), 0);
  const addWord = async (word, meaning, picked) => commit(uid, [wordOp(view.lesson, word, meaning, await enrich(word, meaning, picked), nextOrder)]);
  const importWords = async (pairs) => {
    await commit(uid, pairs.map((p, i) => wordOp(view.lesson, p.word, p.meaning, enrichOffline(p.word, p.meaning), nextOrder + i)));
    close();
    tell('success', 'Thành công', `Đã tạo ${pairs.length} từ mới!`);
  };
  const editWord = async (w) => {
    const meaning = await ask('Sửa nghĩa:', w.meaning);
    if (meaning && meaning !== w.meaning) run(() => commit(uid, [{ type: 'update', id: w.id, data: { meaning } }]));
  };
  const deleteWord = async (w) => {
    if (await confirmDelete('Xóa từ này?', w.word)) run(() => commit(uid, [{ type: 'delete', id: w.id }]));
  };

  const grid = (
    <WordGrid
      key={`${view.lesson}|${view.folder}|${filter}`}
      words={filter === null ? scope : scope.filter((w) => w.status === filter)}
      onReorder={view.lesson && !daily && filter === null ? (from, to) => run(() => commit(uid, reorder(scope, from, to))) : null}
      onEdit={editWord}
      onMove={(word) => setDialog({ type: 'moveWord', word })}
      onDelete={daily ? null : deleteWord}
    />
  );
  const list = lessons(lists, words || []);

  return (
    <>
      <div className="wrapper">
        {!teacher && !view.folder && !view.lesson && <DueStrip items={upcoming(classes || [], deadlines, Date.now())} />}
        <StudyHub words={scope} filter={filter} onFilter={setFilter} />
        <div className="tabs-2x2">
          <button className={`tab-btn-flat${view.tab === 'all' ? ' active' : ''}`} onClick={() => go(atHome('all'))}>📖 Bài học</button>
          <button className={`tab-btn-flat${view.tab === 'folders' ? ' active' : ''}`} onClick={() => go(atHome('folders'))}>📁 Thư mục</button>
        </div>
        {!words ? (
          <div className="vb-loading">⏳ Đang tải dữ liệu...</div>
        ) : view.folder || view.lesson ? (
          <div className="vb-view" key={`${view.folder}|${view.lesson}`}>
            <h3 className="vb-title">
              {view.lesson ? `📖 ${view.lesson}` : view.folder === DAILY ? '🗓️ Daily Vocab' : `📁 ${view.folder}`}
              {view.folder === DAILY && !view.lesson && <button className="btn-edit" onClick={() => run(() => syncDaily(uid, docs), 'Từ vựng mỗi ngày đã mới nhất.')}>🔄 Đồng bộ</button>}
            </h3>
            <div className="vb-bar">
              <button className="btn-edit" onClick={back}>← Quay Lại</button>
              <button className="btn-edit vb-notes" title="Mở Sổ tay nháp bài học" onClick={() => openNotes(classes?.[0])}>📖 Sổ tay nháp</button>
              {view.lesson
                ? !daily && <button className="btn-edit vb-end" onClick={() => setDialog({ type: 'bulk' })}>+ Danh sách</button>
                : view.folder !== DAILY && <button className="btn-create-list vb-end" onClick={() => setDialog({ type: 'newLesson', folder: view.folder })}>+ Tạo Bài học</button>}
            </div>
            {view.lesson && !daily && <AddWord onAdd={addWord} />}
            {(view.lesson || filter !== null) ? (
              <><h3 className="vb-count">{`Danh sách từ (${filter === null ? scope.length : scope.filter((w) => w.status === filter).length})`}</h3>{grid}</>
            ) : view.folder === DAILY ? (
              <div className="v-grid-2col">{days.map((d) => <Card key={d.path} icon="📖" title={d.title} sub={`${d.words.length} thuật ngữ`} onOpen={() => go({ ...view, lesson: d.path })} />)}</div>
            ) : (
              <Lessons items={list.filter((l) => folderOf(l.path) === view.folder)} sub={(l) => `${l.size} thuật ngữ`} menu={lessonMenu} onOpen={(lesson) => go({ ...view, lesson })} />
            )}
          </div>
        ) : filter !== null ? (
          <div className="vb-view"><h3 className="vb-count">{`Danh sách từ (${scope.filter((w) => w.status === filter).length})`}</h3>{grid}</div>
        ) : view.tab === 'all' ? (
          <div className="vb-view" key="all">
            <div className="vb-head"><h3>{`Tất cả Bài học (${list.length})`}</h3><button className="btn-create-list" onClick={() => setDialog({ type: 'newLesson' })}>+ Tạo Bài học</button></div>
            <Lessons items={list} sub={(l) => `${l.size} từ — 📁 ${folderOf(l.path)}`} menu={lessonMenu} onOpen={(lesson) => go({ tab: 'all', folder: null, lesson })}>
              <Card icon="🗓️" title="Daily Vocab" sub="Từ vựng mỗi ngày — ấn để mở" onOpen={() => go({ tab: 'all', folder: DAILY, lesson: null })} />
            </Lessons>
          </div>
        ) : (
          <div className="vb-view" key="folders">
            <div className="vb-head">
              <h3>Thư mục của bạn</h3>
              <div>
                <button className="btn-create-list vb-books" onClick={() => window.CurriculumPersonal?.openPicker()}>📚 Thêm giáo trình</button>
                <button className="btn-create-list" onClick={createFolder}>+ Tạo Thư mục</button>
              </div>
            </div>
            {(teacher || classes?.length > 0) && <ClassesBanner teacher={teacher} count={classes?.length || 0} />}
            <div className="list-grid">
              {folders.map((f) => {
                const inside = all.filter((w) => folderOf(w.listName) === f);
                const size = f === DAILY ? days.length : list.filter((l) => folderOf(l.path) === f).length;
                return (
                  <Card key={f} icon={f === DAILY ? '🗓️' : '📁'} title={f} sub={`${inside.length} từ / ${size} bài học`} onOpen={() => openFolder(f)}
                    menu={f !== DAILY && f !== HOME && [
                      { label: 'Đổi tên', onSelect: () => renameFolder(f) },
                      { label: 'Xóa thư mục', danger: true, onSelect: () => deleteFolder(f) },
                    ]}>
                    {f === DAILY && <span className="vb-auto">Tự động</span>}
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <StudyFab />
      {!view.folder && !view.lesson && user && <KeyButton onClick={() => setDialog({ type: 'join' })} />}
      <NotesButton folder={classes?.[0]} low={Boolean(view.folder || view.lesson)} />
      {dialog?.type === 'join' && <JoinDialog user={user} onClose={close} onJoined={(found) => openClass(found.id)} />}
      {dialog?.type === 'newLesson' && <NewLessonDialog folder={dialog.folder} folders={folders.filter((f) => f !== DAILY)} onCreate={createLesson} onClose={close} />}
      {dialog?.type === 'bulk' && <BulkDialog onImport={importWords} onClose={close} />}
      {dialog?.type === 'moveLesson' && (
        <MoveDialog title={`Chuyển "${lessonName(dialog.path)}"`} options={folders.filter((f) => f !== DAILY && f !== folderOf(dialog.path)).map(folderOption)}
          onMove={(f) => relocate(dialog.path, `${f}/${lessonName(dialog.path)}`, 'Đã chuyển bài học!')} onClose={close} />
      )}
      {dialog?.type === 'moveWord' && (
        <MoveDialog title={`Chuyển "${dialog.word.word}"`} options={list.filter((l) => l.path !== dialog.word.listName).map((l) => lessonOption(l.path))}
          onMove={(to) => run(() => commit(uid, [{ type: 'update', id: dialog.word.id, data: { listName: to } }]), 'Đã chuyển Bài học!')} onClose={close} />
      )}
    </>
  );
}

function Lessons({ items, sub, menu, onOpen, children }) {
  return (
    <>
      <div className="v-grid-2col">
        {children}
        {items.map((l) => <Card key={l.path} icon="📖" title={lessonName(l.path)} sub={sub(l)} menu={menu(l.path)} onOpen={() => onOpen(l.path)} />)}
      </div>
      {!items.length && <p className="vb-empty">Chưa có Bài học nào.</p>}
    </>
  );
}

function Card({ icon, title, sub, menu, onOpen, children }) {
  return (
    <div className="list-card">
      <button className="vb-card-open" onClick={onOpen}><span className="list-title">{`${icon} ${title}`}</span><span className="list-count">{sub}</span></button>
      {menu && <Menu className="folder-dots-btn" label={`Tùy chọn cho ${title}`} items={menu}>⋮</Menu>}
      {children}
    </div>
  );
}

function ClassesBanner({ teacher, count }) {
  return (
    <div className="cls-moved">
      <span className="t">🎓 {teacher ? 'Thư mục giảng dạy' : 'Lớp học của bạn'} ({count}) đã chuyển sang mục <b>Giáo trình</b>.</span>
      <a className="btn-create-list" href="classes.html">Mở Giáo trình →</a>
    </div>
  );
}
