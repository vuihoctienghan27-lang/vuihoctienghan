import { useEffect, useRef, useState } from 'react';
import EditorWindow, { leave } from '../shared/EditorWindow.jsx';
import RichEditor from '../shared/RichEditor.jsx';
import { startGrammarQuiz } from '../shared/grammarQuiz.js';
import { confirmDelete, Dialog, fail, tell } from '../vocab/Dialog.jsx';
import { agoText, allows, averageRight, byOrder, dueAfter, dueStatus, dueText, inputTime, millis, quizRows, studentName, toGrade, unfinished, withNames } from './logic.js';
import { deletePrompt, readRoster, remind, saveDue, savePrompt } from './data.js';
import { fillAttempt, isInteractive, noteAnswers } from './quizAttempt.js';
import { exerciseHtml, grammarHtml } from './grammarHtml.js';
import { parseExercises } from './pasted.js';
import { exercisePrompt } from './prompts.js';
import { copyText, plainText } from './copy.js';
import { useStudentWork } from './useClasses.js';
import Grading from './Grading.jsx';
import './exercise.css';
import './teacher.css';

const countQuestions = (html) => { const t = document.createElement('template'); t.innerHTML = html || ''; return t.content.querySelectorAll('.quiz-q').length; };

// Tab Bài tập của giáo viên: soạn đề, đặt hạn, xem tiến độ, chấm bài
export default function TeacherExercise({ exercise, folder, exId, lesson, user, words, grammar }) {
  const { data, error } = exercise;
  const [open, setOpen] = useState(null); // cửa sổ đang mở: edit | import | gemini | due
  const [roster, setRoster] = useState([]);
  useEffect(() => {
    let live = true;
    readRoster(folder.id).then((r) => { if (live) setRoster(r); }, (e) => console.warn('[Lớp học] Không đọc được danh sách học viên:', e.message));
    return () => { live = false; };
  }, [folder.id]);
  const attempts = withNames(useStudentWork(folder.id, exId, 'quiz_attempts'), roster);
  const submissions = withNames(useStudentWork(folder.id, exId, 'submissions'), roster);
  if (data === undefined) return <p className="vb-loading">{error ? `Không tải được: ${error.message}` : '⏳ Đang tải...'}</p>;
  const hasPrompt = Boolean(data?.promptHtml?.trim());
  const interactive = isInteractive(data);
  const due = millis(data?.dueAt), total = countQuestions(data?.promptHtml);
  const close = () => setOpen(null);
  const at = { folder, exId, lesson };
  const remove = async () => {
    if (!await confirmDelete('Xóa đề bài tập?', `Xóa đề bài và hạn nộp của bài "${lesson}". Bài học viên đã nộp vẫn được giữ.`)) return;
    deletePrompt(folder.id, exId).then(() => tell('success', 'Đã xóa đề bài tập'), fail);
  };
  return (
    <>
      <div className="cl-grammar-head">
        <h3>📝 Bài tập buổi học</h3>
        <div className="cl-tools">
          <button className="btn-create-list tx-blue" onClick={() => setOpen('edit')}>{hasPrompt ? '✏️ Sửa đề bài' : '📝 + Dán đề bài tập'}</button>
          <button className="btn-create-list tx-green" onClick={() => setOpen('import')}>📥 Nhập bài tập (JSON)</button>
          <button className="btn-create-list tx-purple" onClick={() => setOpen('gemini')}>🤖 Tạo Prompt Gemini</button>
        </div>
      </div>
      <div className="exercise-card">
        <div className="ex-card-head tx-head">📋 Đề bài &amp; Yêu cầu{hasPrompt && <button className="btn-icon-flat cl-danger" title="Xóa đề bài" onClick={remove}>🗑️ Xóa đề</button>}</div>
        {hasPrompt && <TeacherDue {...{ due, total, attempts, submissions, user, lesson }} folderId={folder.id} onEdit={() => setOpen('due')} />}
        {hasPrompt ? <Paper html={data.promptHtml} /> : <div className="cl-empty"><div className="cl-big">📝</div><b>Chưa có đề bài tập nào cho buổi học này.</b><p>Dán đề từ Google Docs hoặc nhập bài tập JSON từ Gemini.</p></div>}
      </div>
      {interactive && <Progress {...{ attempts, total, due }} roster={roster.filter((s) => allows(s, 'exercise'))} html={data.promptHtml} />}
      {(!interactive || submissions?.length > 0) && <Submissions {...{ submissions, due, folder, exId }} />}
      {open === 'edit' && <PromptEditor {...at} html={data?.promptHtml || ''} onClose={close} />}
      {open === 'import' && <ImportDialog {...at} replaces={hasPrompt} onClose={close} />}
      {open === 'gemini' && <GeminiDialog {...{ folder, lesson, words, grammar }} onClose={close} />}
      {open === 'due' && <DueDialog {...at} due={due} onClose={close} />}
    </>
  );
}

// Đề bài; bài tương tác bấm thử được. attempt: điền sẵn câu trả lời của một học viên và khoá lại, chỉ để xem
function Paper({ html, attempt }) {
  const box = useRef(null);
  useEffect(() => {
    const root = box.current;
    root.innerHTML = html;
    root.querySelectorAll('.quiz-section').forEach((section) => startGrammarQuiz(section, { forgiveMatch: true }));
    if (!attempt) return;
    fillAttempt(root, attempt.answers);
    noteAnswers(root, attempt.answers);
    root.querySelectorAll('input, textarea').forEach((x) => { x.readOnly = true; });
    root.querySelectorAll('button').forEach((x) => { x.disabled = true; });
  }, [html, attempt]);
  return <div className={`exercise-prompt-body${attempt ? ' tq-readonly' : ''}`} ref={box} />;
}

// ── Soạn đề ──
function PromptEditor({ html, folder, exId, lesson, onClose }) {
  const editor = useRef(null);
  const [tab, setTab] = useState('edit');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const change = (next) => { if (next === 'view') setPreview(editor.current.innerHTML); setTab(next); };
  const close = () => leave(changed, onClose);
  useEffect(() => { editor.current.focus(); }, []);
  const save = async () => {
    const next = editor.current.innerHTML.trim();
    if (!editor.current.textContent.trim() && !/<(img|table|iframe)\b/i.test(next)) { tell('warning', 'Vui lòng nhập hoặc dán nội dung đề bài tập!'); return; }
    setBusy(true);
    try {
      await savePrompt(folder.id, exId, lesson, next, plainText(next));
      onClose();
      tell('success', 'Đã lưu đề bài tập!', 'Học viên đã có thể xem đề và làm bài.');
    } catch (e) { fail(e); setBusy(false); }
  };
  const footer = <div className="gfm-buttons"><button onClick={close}>Hủy bỏ</button><button className="gfm-submit" disabled={busy} onClick={save}>{busy ? 'Đang lưu...' : '💾 Lưu đề bài tập'}</button></div>;
  return (
    <EditorWindow badge="📝 BÀI TẬP" name={lesson} folder={folder.name} tabs={[['edit', '✏️ Soạn đề bài'], ['view', '👁️ Xem trước']]} tab={tab} onTab={change} onClose={close} footer={footer}>
      <RichEditor ref={editor} hidden={tab !== 'edit'} html={html} onChange={() => setChanged(true)} badge="💡 Ghi chú / Ví dụ mẫu" placeholder="Dán đề bài tập từ Google Docs (Ctrl + V) hoặc gõ trực tiếp tại đây..." />
      {tab === 'view' && <div className="gfm-preview-wrapper"><div className="gfm-preview-card"><h2><span className="gfm-badge">📋 ĐỀ BÀI TẬP</span> {lesson}</h2>{preview.trim() ? <Paper html={preview} /> : <p>Chưa có nội dung đề bài.</p>}</div></div>}
    </EditorWindow>
  );
}

function ImportDialog({ replaces, folder, exId, lesson, onClose }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const { questions, skipped } = parseExercises(text);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await savePrompt(folder.id, exId, lesson, exerciseHtml(questions), JSON.stringify(questions, null, 2), questions);
      onClose();
      tell('success', '🎉 Đã lưu bài tập tương tác!', `Đã tạo ${questions.length} câu cho bài học.`);
    } catch (err) { fail(err); setBusy(false); }
  };
  return (
    <Dialog title="📥 Nhập bài tập từ Gemini" width={860} onClose={onClose}>
      <form className="vb-form" onSubmit={save}>
        <p>Dán <b>mảng JSON</b> Gemini trả về. Trang sẽ chuyển thành bài tập tương tác: trắc nghiệm, điền từ, đúng/sai, nối cặp (tự chấm) và dịch (xem đáp án tham khảo).</p>
        <textarea autoFocus className="tx-json" aria-label="JSON bài tập" value={text} onInput={(e) => setText(e.target.value)} placeholder='[{"type":"mc","question":"...","options":["..."],"answer":1,"explain":"..."}]' />
        {text.trim() && <p role="status">{questions.length ? <b className="ex-green">✅ Nhận diện {questions.length} câu bài tập.{skipped > 0 && ` Bỏ qua ${skipped} câu không rõ dạng.`}</b> : <b className="tx-red">Chưa đọc được câu nào, hãy kiểm tra lại JSON.</b>}</p>}
        {replaces && <p>⚠️ Đề hiện tại của bài sẽ được thay bằng đề mới.</p>}
        <div className="vb-buttons"><button type="button" className="btn-edit" onClick={onClose}>Hủy</button><button className="btn-create-list" disabled={busy || !questions.length}>{busy ? 'Đang lưu...' : '💾 Lưu bài tập tương tác'}</button></div>
      </form>
    </Dialog>
  );
}

function GeminiDialog({ folder, lesson, words, grammar, onClose }) {
  const [text] = useState(() => exercisePrompt({ lesson, folder: folder.name, words, grammar: byOrder(grammar).map((g, i) => ({ title: g.title || `Ngữ pháp ${i + 1}`, text: plainText(grammarHtml(g)) })) }));
  return (
    <Dialog title="🤖 Prompt Gemini tạo bài tập" width={720} onClose={onClose}>
      <div className="vb-form">
        <p>Đã tổng hợp <b>{words.length} từ vựng</b> và <b>{grammar.length} ngữ pháp</b> của bài. Sao chép rồi dán vào Gemini để nhận bài tập, sau đó dán kết quả ở nút Nhập bài tập.</p>
        <textarea autoFocus readOnly className="tx-json" aria-label="Prompt" value={text} />
        <div className="vb-buttons"><a className="btn-edit tx-link" href="https://gemini.google.com" target="_blank" rel="noreferrer">↗ Mở Gemini</a><button className="btn-create-list" onClick={() => copyText(text, 'Đã sao chép prompt tạo bài tập!')}>📋 Sao chép Prompt</button></div>
      </div>
    </Dialog>
  );
}

// ── Hạn nộp ──
function TeacherDue({ due, total, attempts, submissions, user, folderId, lesson, onEdit }) {
  const [busy, setBusy] = useState(false);
  if (!due) return <div className="dl-bar dl-none"><span>📅 Chưa đặt hạn nộp cho bài tập này.</span><button className="dl-btn" onClick={onEdit}>⏰ Đặt hạn nộp</button></div>;
  const status = dueStatus({ due }, Date.now());
  const send = async () => {
    setBusy(true);
    try {
      const late = unfinished((await readRoster(folderId)).filter((s) => allows(s, 'exercise')), attempts, submissions, total).filter((s) => s.id !== user.uid);
      if (!late.length) tell('success', 'Tất cả học viên đã hoàn thành bài này 🎉');
      else {
        const { isConfirmed } = await window.Swal.fire({ titleText: `🔔 Nhắc ${late.length} học viên?`, text: late.map(studentName).join(', '), showCancelButton: true, confirmButtonText: 'Gửi nhắc nhở', cancelButtonText: 'Hủy', confirmButtonColor: '#b45309' });
        if (isConfirmed) { await remind(user, folderId, lesson, due, late.map((s) => s.id)); tell('success', `Đã gửi nhắc nhở cho ${late.length} học viên`); }
      }
    } catch (e) { fail(e); }
    setBusy(false);
  };
  return (
    <div className={`dl-bar dl-${status.tone}`}>
      <span>📅 Hạn nộp: <b>{dueText(due)}</b> · {status.text}</span>
      <span className="dl-actions"><button className="dl-btn" disabled={busy || !attempts || !submissions} onClick={send}>🔔 Nhắc học viên chưa làm</button> <button className="dl-btn" onClick={onEdit}>✏️ Đổi hạn</button></span>
    </div>
  );
}

const QUICK = [['+1 ngày', 1], ['+3 ngày', 3], ['+1 tuần', 7], ['+2 tuần', 14]];
function DueDialog({ due, folder, exId, lesson, onClose }) {
  const [value, setValue] = useState(() => inputTime(due || dueAfter(7, Date.now())));
  const [busy, setBusy] = useState(false);
  const save = async (ms) => {
    setBusy(true);
    try { await saveDue(folder.id, exId, ms); onClose(); tell('success', ms ? `Đã đặt hạn: ${dueText(ms)}` : 'Đã xoá hạn nộp'); } catch (e) { fail(e); setBusy(false); }
  };
  return (
    <Dialog title="⏰ Hạn nộp bài tập" onClose={onClose}>
      <form className="vb-form" onSubmit={(e) => { e.preventDefault(); save(new Date(value).getTime()); }}>
        <label>Bài: {lesson}<input autoFocus required type="datetime-local" value={value} onInput={(e) => setValue(e.target.value)} /></label>
        <div className="cl-tools">{QUICK.map(([label, days]) => <button key={days} type="button" className="btn-edit" onClick={() => setValue(inputTime(dueAfter(days, Date.now())))}>{label}</button>)}</div>
        <div className="vb-buttons">
          {due > 0 && <button type="button" className="btn-edit cl-danger" disabled={busy} onClick={() => save(0)}>Xoá hạn</button>}
          <button type="button" className="btn-edit" onClick={onClose}>Hủy</button><button className="btn-create-list" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu hạn nộp'}</button>
        </div>
      </form>
    </Dialog>
  );
}

// ── Tiến độ bài tương tác ──
const FILTERS = [['all', 'Tất cả', () => true], ['todo', 'Chưa xong', (r) => !r.finished], ['done', 'Hoàn thành', (r) => r.finished]];
function Progress({ attempts, total, due, roster, html }) {
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const now = Date.now(), rows = quizRows(attempts || [], roster, total), started = rows.filter((r) => r.attempt).length, average = averageRight(rows);
  const shown = rows.filter(FILTERS.find(([key]) => key === filter)[2]);
  const viewing = rows.find((r) => r.id === openId);
  return (
    <div className="ex-mine tx-box">
      <div className="ex-mine-head"><h4>📊 Tiến độ bài tập tương tác</h4><span className="tx-note">{started}/{rows.length} học viên đã làm · {rows.filter((r) => r.finished).length} hoàn thành{average !== null && <> · tỉ lệ đúng TB <b>{average}%</b></>}</span></div>
      {!attempts && <p className="vb-loading">⏳ Đang tải...</p>}
      {attempts && !rows.length && <div className="cl-empty"><div className="cl-big">📭</div>Chưa có học viên nào làm bài tập này.</div>}
      {rows.length > 0 && <div className="tq-filters">{FILTERS.map(([key, label, test]) => <button key={key} className={`tq-chip${filter === key ? ' on' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label} ({rows.filter(test).length})</button>)}</div>}
      {rows.length > 0 && !shown.length && <p className="tx-note">Không có học viên nào trong mục này.</p>}
      {shown.map((r) => <ProgressRow key={r.id} row={r} due={due} now={now} onOpen={() => setOpenId(r.id)} />)}
      {viewing?.attempt && (
        <Dialog title={`Bài làm của ${viewing.name}`} width={900} className="cl-grammar-view" onClose={() => setOpenId(null)}>
          <p className="tx-note">{viewing.email}{viewing.at > 0 && ` · cập nhật ${agoText(viewing.at, now)}`}</p>
          <p className="tq-legend"><span className="is-right">Đáp án đúng</span><span className="is-wrong">Học viên chọn sai</span><span>Chưa làm</span></p>
          <Paper html={html} attempt={viewing.attempt} />
        </Dialog>
      )}
    </div>
  );
}

function ProgressRow({ row, due, now, onOpen }) {
  const { attempt, name, email, at, answered, correct, total, finished, right } = row;
  const late = due > 0 && now > due;
  return (
    <div className={`tq-row${attempt ? '' : ' tq-row-empty'}`}>
      <Who name={name} detail={[email, at > 0 && agoText(at, now)].filter(Boolean).join(' · ')} />
      {!attempt && <span className={`tq-badge${late ? ' is-late' : ''}`}>{late ? '⛔ Quá hạn · chưa làm' : 'Chưa làm'}</span>}
      {attempt && (
        <>
          <div className="tq-progress">
            <div className="tq-bar"><i className={finished ? 'is-done' : ''} style={{ width: `${total ? Math.min(100, (answered / total) * 100) : 0}%` }} /></div>
            <div className="tq-stats">{finished ? '✅ Hoàn thành' : `Đã làm ${answered}/${total}`} · đúng <b>{correct}/{answered}</b>{right !== null && ` (${right}%)`}{late && !finished && <span className="tq-badge is-late">⛔ Quá hạn</span>}{due > 0 && finished && at > due && <span className="tq-badge is-warn">Nộp muộn</span>}</div>
          </div>
          <button className="btn-create-list tx-blue" onClick={onOpen}>👁️ Xem bài làm</button>
        </>
      )}
    </div>
  );
}

function Who({ name, detail, photo }) {
  return (
    <div className="tq-who">
      <span className="tq-avatar">{/^https:\/\//.test(photo || '') ? <img src={photo} alt="" referrerPolicy="no-referrer" /> : name[0].toUpperCase()}</span>
      <div><b>{name}</b><small>{detail}</small></div>
    </div>
  );
}

// ── Bài viết đã nộp ──
function Submissions({ submissions, due, folder, exId }) {
  const [openId, setOpenId] = useState(null);
  const open = submissions?.find((s) => s.id === openId);
  const time = (s) => (millis(s.submittedAt) ? new Date(millis(s.submittedAt)).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '');
  return (
    <div className="ex-mine tx-box">
      <div className="ex-mine-head"><h4>👥 Danh sách học viên nộp bài</h4><span className="tx-note">Mở bài làm để chấm và sửa lỗi</span></div>
      {!submissions && <p className="vb-loading">⏳ Đang tải...</p>}
      {submissions?.length === 0 && <div className="cl-empty"><div className="cl-big">📭</div><b>Chưa có học viên nào nộp bài tập cho bài học này.</b><p>Khi học viên gửi bài, bài làm sẽ tự hiện ở đây để bạn chấm.</p></div>}
      {toGrade(submissions || []).map((s) => {
        const graded = s.status === 'graded';
        return (
          <div key={s.id} className="tq-row">
            <Who name={studentName(s)} photo={s.studentPhoto} detail={[s.studentEmail, time(s)].filter(Boolean).join(' · ')} />
            <span className={`ex-status ${graded ? 'is-graded' : 'is-waiting'}`}>{graded ? `✅ Đã chấm: ${s.score || 'Đạt'}` : '⏳ Chờ chấm'}</span>
            {due > 0 && millis(s.submittedAt) > due && <span className="tq-badge is-warn">⏰ Nộp muộn</span>}
            <button className={`btn-create-list ${graded ? 'tx-green' : 'tx-blue'}`} onClick={() => setOpenId(s.id)}>{graded ? '✏️ Xem & Sửa chấm' : '✍️ Chấm bài'}</button>
          </div>
        );
      })}
      {open && <Grading submission={open} time={time(open)} {...{ folder, exId }} onClose={() => setOpenId(null)} />}
    </div>
  );
}
