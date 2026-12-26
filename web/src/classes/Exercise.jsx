import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { startGrammarQuiz } from '../shared/grammarQuiz.js';
import { fail } from '../vocab/Dialog.jsx';
import { completion, dueStatus, dueText, millis } from './logic.js';
import { clearAttempt, readSavedAttempt, saveAttempt, saveMistake } from './data.js';
import { attemptKey, fillAttempt, isInteractive, mistakeOf, newerAttempt, readAttempt, revealTranslation } from './quizAttempt.js';
import { useSubmission } from './useClasses.js';
import Worksheet, { textHtml } from './Worksheet.jsx';
import './exercise.css';

// Tab Bài tập của học viên. exercise: { data: undefined (đang tải) | null | {...}, error }
export default function Exercise({ exercise, folder, exId, lesson, user }) {
  const { data, error } = exercise;
  const [quiz, setQuiz] = useState(null); // tiến độ bài tương tác: { answered, correct, total, at }
  const submission = useSubmission(folder.id, exId, user.uid);
  if (data === undefined) return <p className="vb-loading">{error ? `Không tải được: ${error.message}` : '⏳ Đang tải...'}</p>;
  const hasPrompt = Boolean(data?.promptHtml?.trim());
  const interactive = isInteractive(data);
  const due = millis(data?.dueAt);
  const done = interactive ? completion(quiz && { ...quiz, updatedAt: quiz.at }) : completion(null, submission);
  return (
    <>
      {hasPrompt && !interactive && <WorkBar {...{ data, submission, folder, exId, lesson, user }} />}
      <h3 className="ex-heading">📝 Bài tập buổi học</h3>
      <div className="exercise-card">
        <div className="ex-card-head">📋 Đề bài &amp; Yêu cầu</div>
        {hasPrompt && due > 0 && <DueBar due={due} done={done} />}
        {!hasPrompt && <div className="cl-empty"><div className="cl-big">📝</div><b>Chưa có đề bài tập nào cho buổi học này.</b><p>Giáo viên chưa đăng đề bài cho buổi học này.</p></div>}
        {hasPrompt && !interactive && <div className="exercise-prompt-body" dangerouslySetInnerHTML={{ __html: data.promptHtml }} />}
        {hasPrompt && interactive && <Quiz key={exId} html={data.promptHtml} {...{ folderId: folder.id, exId, lesson, user, quiz }} onProgress={setQuiz} />}
      </div>
      {hasPrompt && !interactive && <MyWork submission={submission} />}
    </>
  );
}

function DueBar({ due, done }) {
  const status = dueStatus({ due, ...done }, Date.now());
  return <div className={`dl-bar dl-${status.tone}`}><span>📅 Hạn nộp: <b>{dueText(due)}</b></span><b>{status.text}</b></div>;
}

// ── Bài viết: làm trong cửa sổ lớn rồi nộp ──
function Status({ submission }) {
  if (submission?.status === 'submitted') return <span className="ex-status is-waiting">⏳ Đã nộp — Chờ giáo viên chấm</span>;
  if (submission?.status === 'graded') return <span className="ex-status is-graded">✅ Đã chấm: {submission.score || 'Đạt'}</span>;
  return <span className="ex-status">📝 Chưa nộp bài</span>;
}

const ACTIONS = { submitted: ['🔄 Xem & Cập nhật bài làm', 'is-waiting'], graded: ['🔄 Xem bài & Sửa lại', 'is-graded'] };
function WorkBar({ data, submission, folder, exId, lesson, user }) {
  const [open, setOpen] = useState(false);
  const [label, tone] = ACTIONS[submission?.status] || ['✍️ Làm bài tập ngay', ''];
  return (
    <div className="ex-bar">
      <span className="ex-bar-icon">📝</span>
      <div className="ex-bar-text"><b>Bài tập: {lesson}</b><div><Status submission={submission} /></div></div>
      <button className={`btn-create-list ex-do ${tone}`} disabled={submission === undefined} onClick={() => setOpen(true)}>{label}</button>
      {open && <Worksheet promptHtml={data.promptHtml} {...{ submission, folder, exId, lesson, user }} onClose={() => setOpen(false)} />}
    </div>
  );
}

function MyWork({ submission }) {
  return (
    <div className="ex-mine">
      <div className="ex-mine-head"><h4>✍️ Bài làm của bạn</h4><Status submission={submission} /></div>
      {submission?.status === 'graded' && (
        <div className="ex-review">
          <div className="ex-mine-head"><b className="ex-green">✅ Kết quả sửa bài &amp; Nhận xét của Giáo viên:</b><span className="ex-status is-graded">🎯 Điểm: <b>{submission.score || 'Đạt'}</b></span></div>
          <div className="ex-paper ex-feedback"><b>💬 Lời nhận xét của Giáo viên:</b>{'\n'}{(submission.teacherFeedback || 'Không có nhận xét thêm.').trim()}</div>
          <p className="ex-legend">🔍 Chi tiết sửa lỗi từng câu (chữ sai gạch đỏ <del className="doc-strike">từ sai</del>, chữ sửa đúng màu xanh <ins className="doc-insert">từ đúng</ins>):</p>
          <div className="ex-paper" dangerouslySetInnerHTML={{ __html: submission.correctedHtml || submission.studentWorksheetHtml || textHtml(submission.originalText) }} />
        </div>
      )}
    </div>
  );
}

// ── Bài tập tương tác: trả lời ngay trên đề, tự lưu (Firestore + một bản trên máy) ──
window.revealTranslateAnswer = revealTranslation; // nút "Xem đáp án" nằm trong HTML đề bài gọi hàm này

const readLocal = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const writeLocal = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* máy hết chỗ lưu: vẫn còn bản trên Firestore */ } };

function Quiz({ html, folderId, exId, lesson, user, quiz, onProgress }) {
  const box = useRef(null);
  const [round, setRound] = useState(0); // tăng khi bấm "Làm lại từ đầu"
  const session = useRef(null);
  const key = attemptKey(folderId, exId, user.uid);
  const report = useEffectEvent((root, at) => { const { answered, correct, total } = readAttempt(root); onProgress({ answered, correct, total, at }); });

  useEffect(() => {
    const root = box.current;
    const mine = { timer: 0, ready: false, changed: false, live: true };
    session.current = mine;
    const save = () => {
      clearTimeout(mine.timer);
      if (!mine.changed || !mine.ready) return; // chưa tải xong bài cũ thì chờ, để không ghi đè
      mine.changed = false;
      const state = readAttempt(root), at = Date.now();
      writeLocal(key, { savedAt: at, ...state });
      if (mine.live) report(root, at);
      saveAttempt(user, folderId, exId, lesson, state).catch((e) => console.warn('[Bài tập] Chưa lưu được lên mạng, đã lưu trên máy:', e.message));
    };
    const change = () => { mine.changed = true; clearTimeout(mine.timer); mine.timer = setTimeout(save, 800); };

    root.innerHTML = html;
    root.querySelectorAll('.quiz-section').forEach((section) => startGrammarQuiz(section, {
      forgiveMatch: true,
      onChange: change,
      onResult: (q, ok, detail) => { const { key: item, data } = mistakeOf(root, q, detail); saveMistake(user.uid, { folderId, exId, lesson, item, data }, ok).catch((e) => console.warn('[Sổ câu sai]', e.message)); },
    }));
    root.querySelectorAll('.quiz-translate-card textarea').forEach((x) => x.addEventListener('input', change));
    root.querySelectorAll('.quiz-translate-card .quiz-check-btn').forEach((x) => x.addEventListener('click', change));

    readSavedAttempt(user.uid, folderId, exId).catch((e) => { console.warn('[Bài tập] Không đọc được bài đã lưu, dùng bản trên máy:', e.message); return null; }).then((remote) => {
      if (!mine.live) return;
      const saved = newerAttempt(readLocal(key), remote, millis(remote?.updatedAt));
      fillAttempt(root, saved.attempt?.answers);
      mine.ready = true;
      report(root, saved.at);
      if (saved.local || mine.changed) change();
    });
    const hide = () => { if (document.hidden) save(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', save);
    return () => {
      mine.live = false;
      save();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', save);
    };
  }, [html, folderId, exId, lesson, user, key, round]);

  const restart = async () => {
    const { isConfirmed } = await window.Swal.fire({ title: 'Làm lại từ đầu?', text: 'Toàn bộ câu trả lời đã lưu của bài tập này sẽ bị xoá.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Làm lại', cancelButtonText: 'Huỷ', confirmButtonColor: '#0284c7' });
    if (!isConfirmed) return;
    clearTimeout(session.current.timer);
    session.current.changed = false;
    try { await clearAttempt(user.uid, folderId, exId); } catch (e) { fail(e); return; }
    localStorage.removeItem(key);
    setRound((n) => n + 1);
  };
  const time = quiz?.at ? new Date(quiz.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <>
      {quiz && (
        <div className="ex-saved">
          <span>💾 {quiz.total ? <>Đã làm <b>{quiz.answered}/{quiz.total}</b> câu · đúng <b>{quiz.correct}</b></> : 'Bài làm của bạn'}{time ? ` · đã lưu lúc ${time}` : ' · tự động lưu khi bạn làm bài'}</span>
          <button className="btn-icon-flat" onClick={restart}>↺ Làm lại từ đầu</button>
        </div>
      )}
      <div className="exercise-prompt-body" ref={box} />
    </>
  );
}
