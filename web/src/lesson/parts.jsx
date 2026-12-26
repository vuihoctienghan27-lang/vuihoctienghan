// Những mảnh giao diện dùng chung giữa các tab của trang bài học
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useKeydown } from '../shared/useKeydown.js';
import { cheer, groupCredits, highlight, vocabKeys } from './logic.js';
import { RATES, SLOW, setRate, speak, usePlayer } from './player.js';

// { cur, lesson, media, credits, showWord(phần tử, từ) }
export const LessonContext = createContext(null);
export const useLesson = () => useContext(LessonContext);

export const cx = (...names) => names.filter(Boolean).join(' ');

export const Empty = ({ icon, children }) => <div className="cl-empty"><div className="big">{icon}</div>{children}</div>;

// Chạy lại hiệu ứng CSS: gỡ class rồi gắn lại
export function replay(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

// ---------- Ảnh ----------
export function Picture({ id, className, onZoom }) {
  const { media, credits } = useLesson();
  if (!media[id]) return null;
  return <img className={className} src={media[id]} alt="" title={credits[id]?.t} onClick={onZoom && (() => onZoom(media[id]))} />;
}

export function Credits({ items }) {
  const { media, credits } = useLesson();
  const rows = groupCredits(items, media, credits);
  if (!rows.length) return null;
  return (
    <details className="cl-credits">
      <summary>{`📷 Nguồn ảnh (${rows.length})`}</summary>
      <ul>
        {rows.map((r) => (
          <li key={r.text + r.url}><b className="kr">{r.names}</b>{': '}{r.url ? <a href={r.url} target="_blank" rel="noopener nofollow">{r.text}</a> : r.text}</li>
        ))}
      </ul>
    </details>
  );
}

// ---------- Câu tiếng Hàn có tô từ vựng của bài ----------
// openable = false: từ vẫn được tô nhưng bấm vào không mở nghĩa
export function Korean({ text, openable = true }) {
  const { lesson, showWord } = useLesson();
  const parts = useMemo(() => highlight(text, vocabKeys(lesson.words)), [text, lesson.words]);
  return parts.map((p, i) => (p.word == null ? p.text : (
    <span key={i} className="cl-vh" onClick={openable ? (e) => { e.stopPropagation(); showWord(e.currentTarget, lesson.words[p.word]); } : undefined}>{p.text}</span>
  )));
}

// Ô nghĩa của từ vừa bấm. at: { left, bottom } theo trang
export function WordPop({ word, at, onClose }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const max = window.scrollX + document.documentElement.clientWidth - box.current.offsetWidth - 12;
    box.current.style.left = `${Math.max(8, Math.min(at.left, max))}px`;
    box.current.style.top = `${at.bottom + 6}px`;
  }, [at]);
  useEffect(() => {
    const away = (e) => { if (!box.current?.contains(e.target) && !e.target.closest('.cl-vh')) onClose(); };
    document.addEventListener('click', away);
    return () => document.removeEventListener('click', away);
  }, [onClose]);
  return createPortal(
    <div className="cl-pop" ref={box}>
      <div className="w kr">{`${word.word} `}<button className="cl-say" aria-label="Nghe" onClick={() => speak(word.word)}>🔊</button></div>
      <div>{word.meaning}</div>
    </div>, document.body);
}

// ---------- Nút 🐢: bấm = bật / tắt nghe chậm, ấn giữ hoặc chuột phải = chọn tốc độ ----------
export function SlowButton() {
  const { rate } = usePlayer();
  const [anchor, setAnchor] = useState(null); // vị trí nút khi bảng tốc độ đang mở
  const press = useRef({ timer: 0, long: false });
  const open = (el) => { press.current.long = true; setAnchor(el.getBoundingClientRect()); };
  const release = () => clearTimeout(press.current.timer);
  useEffect(() => release, []);
  const slow = rate !== 1;
  return (
    <>
      <button
        type="button" className={cx('cl-btn cl-slow', slow && 'on')} aria-pressed={slow} aria-label="Tốc độ nghe"
        title="Bấm: nghe chậm 0.75× · Ấn giữ: chọn tốc độ khác"
        onPointerDown={(e) => {
          if (e.button > 0) return;
          const el = e.currentTarget;
          release();
          press.current = { long: false, timer: setTimeout(() => open(el), 450) };
        }}
        onPointerUp={release} onPointerCancel={release} onPointerLeave={release}
        onContextMenu={(e) => { e.preventDefault(); release(); open(e.currentTarget); }}
        onClick={() => {
          if (press.current.long) press.current.long = false; // vừa ấn giữ để mở bảng
          else setRate(slow ? 1 : SLOW);
        }}
      >
        {slow ? <>{'🐢 '}<span className="r">{`${rate}×`}</span></> : '🐢'}
      </button>
      {anchor && <RateMenu anchor={anchor} rate={rate} onClose={() => setAnchor(null)} />}
    </>
  );
}

function RateMenu({ anchor, rate, onClose }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h, style } = box.current;
    style.left = `${Math.min(Math.max(8, anchor.left + anchor.width / 2 - w / 2), window.innerWidth - w - 8)}px`;
    style.top = `${anchor.bottom + 6 + h > window.innerHeight ? anchor.top - h - 6 : anchor.bottom + 6}px`;
  }, [anchor]);
  useKeydown((e) => { if (e.key === 'Escape') onClose(); });
  useEffect(() => {
    const away = (e) => { if (!box.current?.contains(e.target)) onClose(); };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('scroll', onClose, { passive: true });
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('scroll', onClose); };
  });
  return createPortal(
    <div className="cl-rate-menu" role="menu" ref={box}>
      {RATES.map((r) => (
        <button key={r} type="button" role="menuitemradio" aria-checked={r === rate} className={r === rate ? 'on' : ''} onClick={() => { setRate(r); onClose(); }}>{r === 1 ? 'Thường' : `${r}×`}</button>
      ))}
    </div>, document.body);
}

export const ViButton = ({ on, onToggle }) => <button className={cx('cl-btn', on && 'on')} aria-pressed={on} onClick={onToggle}>🇻🇳 Bản dịch</button>;

// Nút nghe lần lượt, đổi thành "Dừng" khi chuỗi của nó đang chạy
export function PlayButton({ sequence, label, onClick, primary = true }) {
  const playing = usePlayer().sequence === sequence;
  return <button className={cx('cl-btn', primary && 'pri')} onClick={onClick}>{playing ? '⏹ Dừng' : label}</button>;
}

// ---------- Trắc nghiệm của bài nghe, bài đọc ----------
export function ChoiceQuiz({ questions }) {
  const [picked, setPicked] = useState({});
  if (!questions.length) return null;
  const done = Object.keys(picked).length;
  const ok = questions.filter((q, i) => picked[i] === Number(q.answer)).length;
  const percent = Math.round((ok / questions.length) * 100);
  return (
    <div className="grammar-content cl-lq">
      <div className="quiz-section">
        {questions.map((q, i) => {
          const pick = picked[i];
          const answered = pick !== undefined;
          const right = pick === Number(q.answer);
          return (
            <div key={i} className={cx('quiz-q', answered && 'answered')}>
              <div className="quiz-q-text"><b>{`${i + 1}.`}</b> <span className="kr">{q.q}</span>{q.qvi && <div className="qvi">{q.qvi}</div>}</div>
              <div className="quiz-opts">
                {q.options.map((o, k) => (
                  <button key={k} disabled={answered} className={cx('quiz-opt kr', answered && k === Number(q.answer) && 'correct', answered && !right && k === pick && 'wrong')} onClick={() => setPicked({ ...picked, [i]: k })}>{o}</button>
                ))}
              </div>
              {answered && <div className={cx('quiz-feedback show', right ? 'ok' : 'fail')}>{right ? '✅ Chính xác!' : '❌ Chưa đúng rồi!'}</div>}
              {answered && q.explain && <div className="quiz-explain show">{`💡 ${q.explain}`}</div>}
            </div>
          );
        })}
        {done === questions.length && (
          <div className="quiz-score show">{`${percent >= 80 ? '🎉' : percent >= 50 ? '👍' : '💪'} Kết quả: `}<strong>{`${ok}/${questions.length}`}</strong>{` câu đúng (${percent}%)`}</div>
        )}
      </div>
    </div>
  );
}

export const Score = ({ ok, total, label, children }) => <div className="pq-score show">{`${cheer(ok, total)} ${label} `}<b>{`${ok}/${total}`}</b>{' câu '}{children}</div>;

// ---------- Lưu tiến độ trên máy ----------
export function useSaved(key, empty) {
  const [value, setValue] = useState(() => {
    try { return { ...empty, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return empty; }
  });
  const latest = useRef(value); // đọc lần lượt gọi save() từ lần vẽ cũ → luôn tính từ giá trị mới nhất
  const save = (change) => {
    latest.current = change(latest.current);
    setValue(latest.current);
    try { localStorage.setItem(key, JSON.stringify(latest.current)); } catch { /* không lưu được thì thôi */ }
  };
  return [value, save];
}
