import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import AddWord from '../vocab/AddWord.jsx';
import StudyFab from '../vocab/StudyFab.jsx';
import StudyHub from '../vocab/StudyHub.jsx';
import WordGrid from '../vocab/WordGrid.jsx';
import { ask, confirmDelete, Dialog, fail, tell } from '../vocab/Dialog.jsx';
import { BulkDialog } from '../vocab/dialogs.jsx';
import { enrich, enrichOffline } from '../vocab/lexicon.js';
import { realWords, reorder } from '../vocab/logic.js';
import GrammarContent from '../shared/GrammarContent.jsx';
import { useStickyTabs, useTabScroll } from '../shared/tabScroll.js';
import { allows, bookLink, byOrder, exerciseId, lessonWords, nextOrder, shortName, stageOf } from './logic.js';
import { grammarHtml } from './grammarHtml.js';
import { addWords, changeWords, deleteGrammar, saveStatus } from './data.js';
import { bookUrl, openNotes } from './links.js';
import { go, loadDictionary, useExercise, useLessonDocs, useStatuses } from './useClasses.js';
import StudentsDialog from './Students.jsx';
import Exercise from './Exercise.jsx';
import TeacherExercise from './TeacherExercise.jsx';
import { CombinedEditor, GrammarEditor, PasteGrammar } from './GrammarEditors.jsx';
import Library from './Library.jsx';
import { copyText, plainText } from './copy.js';
import './lesson.css';

const run = (work, message) => work().then(() => message && tell('success', message), fail);
const count = ({ items }) => (items ? items.length : '…');

export default function Lesson({ folder, lesson, user, teacher, view, show }) {
  const { id } = folder;
  const tabs = ['words', 'grammar', 'exercise'].filter((part) => allows(folder, part));
  const vocab = useLessonDocs(id, 'words', lesson, tabs.includes('words'));
  const grammar = useLessonDocs(id, 'grammar', lesson, tabs.includes('grammar'));
  const statuses = useStatuses(user.uid, id);
  const words = useMemo(() => lessonWords(realWords(vocab.items || []), statuses), [vocab.items, statuses]);
  const [filter, setFilter] = useState(null);
  const exId = exerciseId(lesson);
  const exercise = useExercise(id, exId, tabs.includes('exercise'));
  const open = tabs.includes(view.tab) ? view.tab : tabs[0];
  const stage = stageOf(folder, lesson);
  const book = allows(folder, 'book') && bookLink(folder, lesson, words);

  // vocab-game.js và các trò chơi đọc danh sách từ qua các biến này, và gọi saveSharedWordStatus khi đổi mức ghi nhớ
  useLayoutEffect(() => {
    window.currentStudyList = words;
    window.activeStatusFilter = filter;
    window.currentListView = lesson;
  }, [words, filter, lesson]);
  useEffect(() => {
    window.saveSharedWordStatus = (folderId, wordId, status) => saveStatus(user, folderId, wordId, status, teacher).catch(fail);
    if (teacher) loadDictionary();
    return () => { window.closeStudy?.(); window.currentStudyList = []; window.currentListView = null; };
  }, [user, teacher]);

  // Giáo viên mở link bài tập: phần chấm bài còn ở trang cũ

  const sentinel = useStickyTabs();
  const rememberScroll = useTabScroll(open, sentinel);
  const tab = (name) => {
    if (name !== open) rememberScroll();
    go({ folderId: id, lesson, tab: name }, true);
  };
  const importWords = async (pairs) => {
    await addWords(id, lesson, pairs.map((p) => ({ ...p, ...enrichOffline(p.word, p.meaning) })), nextOrder(vocab.items || []));
    tell('success', 'Thành công', `Đã tạo ${pairs.length} từ mới trong bài học!`);
  };
  const exerciseTab = <>📝 Bài tập{exercise.data?.promptHtml?.trim() && <b className="ex-has" title="Đã có đề bài tập">✓</b>}</>;
  return (
    <section>
      <StudyHub words={words} filter={filter} onFilter={setFilter} />
      <h3 className="vb-title">📖 {stage && <span className="cl-lesson-stage">[{stage}]</span>} {shortName(folder, lesson)}</h3>
      <div className="vb-bar">
        <button className="btn-edit" onClick={() => go(stage ? { folderId: id, stage } : { folderId: id, tab: 'lessons' })}>← Quay Lại</button>
        <button className="btn-edit vb-notes" onClick={() => openNotes(folder, lesson)}>📖 Sổ tay nháp</button>
        <div className="cl-tools vb-end">
          {book && <a className="btn-create-list cl-book-go" title="Mở bài gốc trong giáo trình: ảnh từ vựng, hội thoại, bài nghe" href={bookUrl(book, id, lesson)}>📚 Học theo giáo trình{book.title && ` · ${book.title}`}</a>}
          {teacher ? (
            <>
              <button className="btn-edit" onClick={() => show((onClose) => <BulkDialog onClose={onClose} onImport={async (pairs) => { await importWords(pairs); onClose(); }} />)}>+ Danh sách</button>
              <button className="btn-edit cl-blue" onClick={() => show((onClose) => <StudentsDialog folder={folder} lesson={lesson} onClose={onClose} />)}>📊 Tiến độ học viên</button>
            </>
          ) : <span className="cl-unlocked">🔑 Đã mở khóa</span>}
        </div>
      </div>
      <div ref={sentinel} aria-hidden="true" />
      <div className="lesson-sub-tabs">
        {tabs.includes('words') && <button className={`tab-btn-flat${open === 'words' ? ' active' : ''}`} onClick={() => tab('words')}>🎴 Từ vựng ({count(vocab)})</button>}
        {tabs.includes('grammar') && <button className={`tab-btn-flat${open === 'grammar' ? ' active' : ''}`} onClick={() => tab('grammar')}>📘 Ngữ pháp ({count(grammar)})</button>}
        {tabs.includes('exercise') && <button className={`tab-btn-flat${open === 'exercise' ? ' active' : ''}`} onClick={() => tab('exercise')}>{exerciseTab}</button>}
      </div>
      {!tabs.length && <div className="cl-empty"><div className="cl-big">🔒</div><b>Giáo viên chưa mở phần nào của bài học này cho bạn.</b></div>}
      {open === 'grammar' && <Grammar {...{ grammar, folder, lesson, teacher }} />}
      {open === 'exercise' && (teacher ? <TeacherExercise {...{ exercise, folder, exId, lesson, user, words }} grammar={grammar.items || []} /> : <Exercise {...{ exercise, folder, exId, lesson, user }} />)}
      {open === 'words' && (
        <>
          <Words {...{ vocab, words, filter, folderId: id, lesson, teacher }} />
          <StudyFab />
        </>
      )}
    </section>
  );
}

function State({ state }) {
  return <p className="vb-loading">{state.error ? `Không tải được: ${state.error.message}` : '⏳ Đang tải...'}</p>;
}

function Words({ vocab, words, filter, folderId, lesson, teacher }) {
  if (!vocab.items) return <State state={vocab} />;
  const shown = filter === null ? words : words.filter((w) => w.status === filter);
  const add = async (word, meaning, picked) => addWords(folderId, lesson, [{ word, meaning, ...await enrich(word, meaning, picked) }], nextOrder(vocab.items));
  const edit = async (w) => {
    const meaning = await ask('Sửa nghĩa:', w.meaning);
    if (meaning && meaning !== w.meaning) run(() => changeWords(folderId, [{ type: 'update', id: w.id, data: { meaning } }]));
  };
  const remove = async (w) => { if (await confirmDelete('Xóa từ này?', w.word)) run(() => changeWords(folderId, [{ type: 'delete', id: w.id }])); };
  return (
    <>
      {teacher && <AddWord onAdd={add} />}
      <h3 className="vb-count">Danh sách từ ({shown.length})</h3>
      <WordGrid key={filter} words={shown} onEdit={edit} onDelete={teacher ? remove : null}
        onReorder={teacher && filter === null ? (from, to) => run(() => changeWords(folderId, reorder(words, from, to))) : null} />
    </>
  );
}

function Grammar({ grammar, folder, lesson, teacher }) {
  const [openId, setOpenId] = useState(null);
  const [tool, setTool] = useState(null); // cửa sổ soạn đang mở: { Window, grammar? }
  const folderId = folder.id;
  if (!grammar.items) return <State state={grammar} />;
  const items = byOrder(grammar.items).map((g, i) => { const no = g.index || i + 1; return { ...g, no, title: g.title || `Ngữ pháp ${no}` }; });
  const open = items.find((g) => g.id === openId);
  const remove = async (g) => { if (await confirmDelete('Xóa ngữ pháp?', `Xóa "${g.title}" khỏi bài học này?`)) run(() => deleteGrammar(folderId, g.id), 'Đã xóa ngữ pháp'); };
  return (
    <>
      <div className="cl-grammar-head">
        <h3>Danh sách Ngữ pháp ({items.length})</h3>
        {teacher && (
          <div className="cl-tools">
            <button className="btn-create-list tx-green" onClick={() => setTool({ Window: Library })}>🗂️ Thư viện Ngữ pháp</button>
            <button className="btn-create-list tx-blue" onClick={() => setTool({ Window: GrammarEditor })}>➕ Thêm Ngữ pháp</button>
            <button className="btn-create-list tx-purple" onClick={() => setTool({ Window: PasteGrammar })}>📋 Nhập nhanh (Dán)</button>
            <button className="btn-edit cl-indigo" onClick={() => setTool({ Window: CombinedEditor })}>📑 Sửa bản tổng hợp</button>
          </div>
        )}
      </div>
      {!items.length && <div className="cl-empty"><div className="cl-big">📘</div><b>Chưa có nội dung ngữ pháp nào trong bài học này.</b>{!teacher && <p>Giáo viên chưa đăng tải ngữ pháp cho bài này.</p>}</div>}
      <div className="cl-grammar-list">
        {items.map((g) => (
          <div key={g.id} className="grammar-card sv-grammar-card">
            <div className="grammar-card-header sv-grammar-header">
              <div className="grammar-card-title sv-grammar-title">
                <span className="grammar-index-badge sv-grammar-badge">Ngữ pháp {g.no}</span>
                <button className="sv-grammar-name" title={g.title} onClick={() => setOpenId(g.id)}>{g.title}</button>
              </div>
              <div className="sv-grammar-tools">
                <div className="sv-grammar-actions">
                  <button className="btn-icon-flat" onClick={() => copyText(`${g.title}\n\n${plainText(grammarHtml(g))}`, 'Đã sao chép nội dung ngữ pháp!')}>📋 Sao chép</button>
                  {teacher && <button className="btn-icon-flat" onClick={() => setTool({ Window: GrammarEditor, grammar: g })}>✏️ Sửa</button>}
                  {teacher && <button className="btn-icon-flat cl-danger" onClick={() => remove(g)}>🗑️ Xóa</button>}
                </div>
                <span className="sv-grammar-view" aria-hidden="true">👁️ Xem<span className="sv-hide-mobile"> chi tiết</span></span>
              </div>
            </div>
          </div>
        ))}
      </div>
      {open && (
        <Dialog title={open.title} badge={`Ngữ pháp ${open.no}`} width={900} className="cl-grammar-view" onClose={() => setOpenId(null)}>
          <GrammarContent html={grammarHtml(open)} title={open.title} libId={open.libId} />
        </Dialog>
      )}
      {tool && <tool.Window {...{ items, folder, lesson }} grammar={tool.grammar} onClose={() => setTool(null)} />}
    </>
  );
}
