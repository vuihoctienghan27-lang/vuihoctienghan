import { useState } from 'react';
import { userDoc } from '../shared/firebase.js';
import { openLogin } from './access.jsx';
import { quizScore } from './logic.js';
import { Credits, Empty, Picture, cx, useLesson } from './parts.jsx';
import { speak, usePlayer } from './player.js';
import Flashcards from './Flashcards.jsx';
import QuizBoard from './QuizBoard.jsx';

const HIDE = [['', '👁 Hiện tất cả'], ['hide-m', 'Che nghĩa'], ['hide-w', 'Che tiếng Hàn']];

// Khảo bài: che tiếng Hàn, chấm ✓ / ✗ từng từ. Kết quả chỉ giữ khi trang còn mở: giáo viên khảo học viên trên máy mình
export default function Words({ quiz, setQuiz }) {
  const { lesson: { words }, media } = useLesson();
  const { on, marks, hide } = quiz;
  const markedOnes = () => new Set(Object.keys(marks).map(Number));
  const [revealed, setRevealed] = useState(markedOnes); // từ đang hiện dù chế độ che đang bật
  const [query, setQuery] = useState('');
  const [flash, setFlash] = useState(false);
  if (!words.length) return <Empty icon="🔤">Bài này chưa có từ vựng.</Empty>;

  const flip = (i, show) => setRevealed((old) => {
    const next = new Set(old);
    if (show ?? !next.has(i)) next.add(i); else next.delete(i);
    return next;
  });
  const setHide = (mode) => { setQuiz({ ...quiz, hide: mode }); setRevealed(markedOnes()); };
  const toggleQuiz = () => {
    if (!on && !hide) setRevealed(markedOnes());
    setQuiz({ ...quiz, on: !on, hide: !on && !hide ? 'hide-w' : hide });
  };
  const mark = (i, kind) => {
    const { [i]: old, ...rest } = marks;
    const undo = old === kind; // bấm lại đúng nút → huỷ chấm, che lại
    const next = undo ? rest : { ...rest, [i]: kind };
    setQuiz({ ...quiz, marks: next, last: undo ? '' : kind });
    flip(i, !undo);
    if (undo) return;
    speak(words[i].word);
    const score = quizScore(next, words.length);
    if (score.done === score.total && score.percent >= 80) window.confetti?.({ particleCount: 120, spread: 75, origin: { x: 0.85, y: 0.8 } });
  };
  const askAgain = (onlyWrong) => {
    const keep = onlyWrong ? Object.entries(marks).filter(([, m]) => m === 'ok') : [];
    const next = Object.fromEntries(keep);
    setQuiz({ ...quiz, marks: next, last: '' });
    setRevealed((old) => new Set([...old].filter((i) => !(i in marks) || i in next)));
  };
  const press = (i) => {
    if (on) return; // đang khảo: bấm thẻ không làm lộ từ
    if (hide) flip(i); else speak(words[i].word);
  };

  const q = query.trim().toLowerCase();
  return (
    <>
      <div className="cl-toolbar">
        <div className="cl-seg" role="group" aria-label="Chế độ tự kiểm tra">
          {HIDE.map(([mode, label]) => <button key={mode} className={hide === mode ? 'on' : ''} aria-pressed={hide === mode} onClick={() => setHide(mode)}>{label}</button>)}
        </div>
        <button id="clQuizBtn" className={cx('cl-btn', on && 'on')} aria-pressed={on} title="Che tiếng Hàn rồi chấm ✓ / ✗ từng từ" onClick={toggleQuiz}>✅ Khảo bài</button>
        <button className="cl-btn" onClick={() => setFlash(true)}>🃏 Flashcard</button>
        <AddToNotebook />
        <span className="grow" />
        <input className="cl-search" type="search" placeholder="Tìm từ hoặc nghĩa…" aria-label="Tìm từ" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className={cx('cl-vgrid', hide, on && 'quiz-on')}>
        {words.map((w, i) => (`${w.word} ${w.meaning}`.toLowerCase().includes(q) ? (
          <div key={i} className={cx('cl-vcard', media[w.id] && 'has-img', revealed.has(i) && 'reveal', marks[i] && `q-${marks[i]}`)} onClick={() => press(i)}>
            <div className="cl-qbtns" onClick={(e) => e.stopPropagation()}>
              <button className="qok" title="Đúng" aria-label="Đúng" onClick={() => mark(i, 'ok')}>✓</button>
              <button className="qno" title="Sai" aria-label="Sai" onClick={() => mark(i, 'no')}>✗</button>
            </div>
            <Picture id={w.id} className="pic" />
            <div className="top"><div className="w kr">{w.word}</div><SayWord id={`w${i}`} word={w.word} /></div>
            <div className="m">{w.meaning}</div>
            {w.ex_kr && <div className="ex"><div className="ko kr">{w.ex_kr}</div>{w.ex_vn && <div className="vi">{w.ex_vn}</div>}</div>}
            <span className="num">{i + 1}</span>
          </div>
        ) : null))}
      </div>
      <Credits items={words.map((w) => ({ id: w.id, label: w.word }))} />
      {flash && <Flashcards onClose={() => setFlash(false)} />}
      {on && <QuizBoard score={quizScore(marks, words.length)} last={quiz.last} onClose={toggleQuiz} onAskAgain={askAgain} />}
    </>
  );
}

function SayWord({ id, word }) {
  const playing = usePlayer().item === id;
  return <button className={cx('cl-say', playing && 'playing')} title="Nghe phát âm" aria-label={`Nghe ${word}`} onClick={(e) => { e.stopPropagation(); speak(word, { id }); }}>🔊</button>;
}

function AddToNotebook() {
  const { cur, lesson, user } = useLesson();
  const add = async () => {
    if (!user) { openLogin(); return; }
    const { Swal } = window;
    try {
      Swal.fire({ title: 'Đang thêm vào Sổ từ…', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
      // Đã thêm giáo trình này rồi thì dùng lại thư mục lần trước
      const before = await userDoc(user.uid).collection('vocabulary').where('src.c', '==', cur.id).limit(1).get();
      const folder = String(before.docs[0]?.data().listName || cur.title).split('/')[0];
      const r = await window.CurriculumPersonal._addToNotebook(cur, [lesson.id], folder);
      const { isConfirmed } = await Swal.fire({
        icon: 'success', title: r.added || r.updated ? 'Đã thêm vào Sổ từ' : 'Sổ từ đã có đủ từ của bài này',
        text: [`📁 ${r.folder}`, r.added && `${r.added} từ mới`, r.updated && `${r.updated} từ cập nhật`].filter(Boolean).join(' · '),
        confirmButtonText: 'Mở Sổ từ', showCancelButton: true, cancelButtonText: 'Đóng', confirmButtonColor: '#4f46e5',
      });
      if (isConfirmed) window.location.href = '../vocab.html';
    } catch (e) { Swal.fire({ icon: 'error', titleText: 'Lỗi', text: e.message }); }
  };
  return <button className="cl-btn" onClick={add}>＋ Thêm vào Sổ từ</button>;
}
