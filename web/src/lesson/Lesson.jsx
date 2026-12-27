// lesson/lesson.html?c=<giáo trình>&l=<bài>#<tab>: trang một bài học
// Mở từ bài trong lớp thì có thêm ?from=<thư mục lớp>&fl=<tên bài trong lớp> → giữ khi chuyển bài và hiện nút quay về lớp.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { db } from '../shared/firebase.js';
import { INDEX, Message, Problem, isAdmin, useUser } from './access.jsx';
import { cleanLesson, exerciseStats, lessonUrl, pronStats, splitTitle, visibleUnits } from './logic.js';
import { LessonContext, WordPop, cx, useSaved } from './parts.jsx';
import { stop } from './player.js';
import { useStickyTabs, useTabScroll } from '../shared/tabScroll.js';
import Words from './Words.jsx';
import Grammar from './Grammar.jsx';
import Dialogues from './Dialogues.jsx';
import Listening from './Listening.jsx';
import { Culture, Reading } from './Passages.jsx';
import Pron from './Pron.jsx';
import Exercises from './Exercises.jsx';

const params = new URLSearchParams(window.location.search);
const cid = params.get('c');
const lid = params.get('l');
const from = params.get('from') ? { folder: params.get('from'), lesson: params.get('fl') || '' } : null;
const classUrl = from && `${INDEX}?${new URLSearchParams({ f: from.folder, ...(from.lesson && { lesson: from.lesson }) })}`;

// optional: chỉ hiện khi bài có phần đó
const TABS = [
  { id: 'words', label: '🔤 Từ vựng', chip: '🔤', unit: 'từ vựng', Body: Words },
  { id: 'grammar', label: '📗 Ngữ pháp', chip: '📗', unit: 'ngữ pháp', Body: Grammar },
  { id: 'dialogues', label: '💬 Hội thoại', chip: '💬', unit: 'hội thoại', Body: Dialogues },
  { id: 'listening', label: '🎧 Nghe', chip: '🎧', unit: 'bài nghe', Body: Listening },
  { id: 'reading', label: '📖 Đọc', chip: '📖', unit: 'bài đọc', Body: Reading, optional: true },
  { id: 'culture', label: '🏮 Văn hóa', Body: Culture, optional: true },
  { id: 'pron', label: '🗣 Phát âm', Body: Pron, optional: true },
  { id: 'exercises', label: '📝 Bài tập', Body: Exercises, optional: true },
];

async function load(user) {
  if (!cid || !lid) return { problem: { type: 'missing' } };
  const access = window.CurriculumAccess;
  const back = `index.html?c=${encodeURIComponent(cid)}`;
  try {
    const ref = db().collection('curricula').doc(cid);
    const curDoc = await access.getWithAccess(user, cid, ref);
    const allowed = await access.allowedLessons(user, cid);
    if (allowed && !allowed.has(lid)) return { problem: { type: 'locked', back } };
    const doc = await ref.collection('lessons').doc(lid).get();
    if (!curDoc.exists || !doc.exists) return { problem: { type: 'missing', back: curDoc.exists ? back : undefined } };
    return { cur: { ...curDoc.data(), id: cid, allowed }, lesson: { ...cleanLesson(doc.data()), id: lid } };
  } catch { return { problem: { type: 'denied' } }; }
}

// Ảnh nằm riêng ở curricula/{c}/media, tải sau để bài hiện ngay. credits: nguồn của ảnh có giấy phép mở
async function loadPictures() {
  const snap = await db().collection('curricula').doc(cid).collection('media').where('lesson', '==', lid).get();
  const docs = snap.docs.map((d) => d.data());
  return { media: Object.assign({}, ...docs.map((d) => d.items)), credits: Object.assign({}, ...docs.map((d) => d.credits)) };
}

export default function Lesson() {
  const user = useUser();
  const [data, setData] = useState(null);
  useEffect(() => {
    if (user === undefined) return undefined;
    let stale = false;
    load(user).then((next) => { if (!stale) setData(next); });
    return () => { stale = true; };
  }, [user]);
  return (
    <main className="cl-wrap">
      {!data && <Message icon="📖">Đang tải bài học…</Message>}
      {data?.problem && <Problem problem={data.problem} what="bài học" user={user} />}
      {data?.lesson && <LessonPage key={user?.uid} {...data} user={user} />}
    </main>
  );
}

function firstTab(lesson) {
  const wanted = window.location.hash.slice(1);
  if (TABS.some((t) => t.id === wanted && (!t.optional || lesson[t.id].length))) return wanted;
  return ['words', 'grammar', 'dialogues'].find((id) => lesson[id].length) || 'words';
}

function LessonPage({ cur, lesson, user }) {
  const [tab, setTab] = useState(() => firstTab(lesson));
  const [pictures, setPictures] = useState({ media: {}, credits: {} });
  const [pop, setPop] = useState(null); // { word, at }: ô nghĩa từ đang mở
  // Giữ khi đổi tab
  const [quiz, setQuiz] = useState({ on: false, marks: {}, last: '', hide: '' });
  const [pron, savePron] = useSaved(`clpr_${cid}_${lid}`, { h: {}, q: {}, l: {} });
  const [work, saveWork] = useSaved(`clex_${cid}_${lid}`, { ok: {}, v: {} });

  useEffect(() => {
    window.learningActive = true; // activity-tracker.js tính giờ học
    loadPictures().then(setPictures, () => {}); // chưa có ảnh hoặc không có quyền → bỏ qua
  }, []);

  const showWord = useCallback((el, word) => {
    const r = el.getBoundingClientRect();
    setPop({ word, at: { left: window.scrollX + r.left, bottom: window.scrollY + r.bottom } });
  }, []);
  const closePop = useCallback(() => setPop(null), []);
  const context = useMemo(() => ({ cur, lesson, user, showWord, ...pictures }), [cur, lesson, user, showWord, pictures]);

  const sentinel = useStickyTabs();
  const rememberScroll = useTabScroll(tab, sentinel);
  const openTab = (id) => {
    if (id !== tab) rememberScroll();
    stop();
    closePop();
    setTab(id);
    history.replaceState(null, '', `#${id}`);
  };

  const { Body } = TABS.find((t) => t.id === tab);
  const isDone = {
    pron: () => { const s = pronStats(lesson.pron, pron); return s.got >= s.all; },
    exercises: () => { const s = exerciseStats(lesson.exercises, work.ok); return s.all > 0 && s.got >= s.all; },
  };
  return (
    <LessonContext value={context}>
      <Header cur={cur} lesson={lesson} user={user} tab={tab} />
      <div className="cl-tabs-sentinel" ref={sentinel} aria-hidden="true" />
      <div className="cl-panel cl-tabs" role="tablist">
        {TABS.filter((t) => !t.optional || lesson[t.id].length).map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} className={cx('cl-tab', t.id === tab && 'active', isDone[t.id]?.() && 'done')} onClick={() => openTab(t.id)}>
            {`${t.label} `}<span className="n">{lesson[t.id].length}</span>
          </button>
        ))}
      </div>
      <div className="cl-panel cl-section">
        <Body key={tab} quiz={quiz} setQuiz={setQuiz} pron={pron} savePron={savePron} work={work} saveWork={saveWork} />
      </div>
      {pop && <WordPop {...pop} onClose={closePop} />}
    </LessonContext>
  );
}

function Header({ cur, lesson, user, tab }) {
  const units = visibleUnits(cur);
  const at = units.findIndex((u) => u.id === lid);
  const no = (cur.units || []).findIndex((u) => u.id === lid) + 1;
  const { main, sub } = splitTitle(lesson.title);
  const url = (id) => lessonUrl(cid, id, { from, tab });
  const { LessonNotes, LessonAnnotate } = window;
  const annotate = isAdmin(user) && LessonAnnotate;

  const notes = () => ({ noteId: `cur_${cid}_${lid}`, folderId: `cur_${cid}`, folderTitle: cur.title, lessonName: `Bài ${no}. ${main}` });
  useEffect(() => {
    document.title = `${main} · ${cur.title}`;
    LessonNotes?.mountFab(notes);
    if (annotate) annotate.mount();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { LessonAnnotate?.setPage(tab); }, [LessonAnnotate, tab]); // mỗi tab một lớp nét vẽ

  const step = (unit, label) => (unit
    ? <a className="cl-btn" href={url(unit.id)} title={unit.title}>{label}</a>
    : <button className="cl-btn" disabled>{label}</button>);
  return (
    <>
      <nav className="cl-crumbs">
        {from
          ? <><a href={classUrl}>← Về bài học trong lớp</a>{' · '}<span className="kr">{cur.title}</span></>
          : <><a href={INDEX}>📚 Giáo trình</a>{' › '}<a className="kr" href={`index.html?c=${encodeURIComponent(cid)}`}>{cur.title}</a></>}
        {' › '}<span>{`Bài ${no}`}</span>
      </nav>
      <section className="cl-hero">
        <div className="eyebrow kr">{`${cur.icon || '📘'} ${cur.title}${lesson.stage ? ` · ${lesson.stage}` : ''}`}</div>
        <h1 className="kr">{main}</h1>
        {sub && <p className="sub">{sub}</p>}
        <div className="chips">
          {TABS.filter((t) => t.chip && (lesson[t.id].length || !['listening', 'reading'].includes(t.id))).map((t) => <span key={t.id} className="cl-chip">{`${t.chip} ${lesson[t.id].length} ${t.unit}`}</span>)}
        </div>
        <div className="nav">
          {from && <a className="cl-btn pri" href={classUrl} title="Quay lại bài này trong thư mục lớp">← Về bài học trong lớp</a>}
          {step(units[at - 1], '← Bài trước')}
          <select aria-label="Chọn bài" value={lid} onChange={(e) => { window.location.href = url(e.target.value); }}>
            {units.map((u) => <option key={u.id} value={u.id}>{`${u.no}. ${splitTitle(u.title).main}`}</option>)}
          </select>
          {step(at >= 0 ? units[at + 1] : null, 'Bài sau →')}
          {isAdmin(user) && <a className="cl-btn" href="admin.html" title="Mở trang soạn">✎ Soạn</a>}
          {annotate && <button type="button" className="cl-btn" title="Vẽ, khoanh, gạch chân, ghi chú thẳng lên bài khi giảng (chỉ giáo viên thấy nút này)" onClick={() => annotate.toggle()}>✏️ Vẽ chú thích</button>}
          {LessonNotes && <button type="button" className="cl-btn" title="Ghi chú nháp riêng cho bài này (lưu vào máy & tài khoản)" onClick={() => LessonNotes.open(notes())}>📖 Sổ tay nháp</button>}
        </div>
      </section>
    </>
  );
}
