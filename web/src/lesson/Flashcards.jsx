import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { shuffle } from '../shared/shuffle.js';
import { useKeydown } from '../shared/useKeydown.js';
import { splitTitle } from './logic.js';
import { cx, useLesson } from './parts.jsx';
import { speak, stop } from './player.js';

export default function Flashcards({ onClose }) {
  const { lesson, media } = useLesson();
  const [cards, setCards] = useState(lesson.words);
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState('word'); // mặt trước: 'word' | 'meaning' | 'picture'
  const [flipped, setFlipped] = useState(false);
  useEffect(() => () => { stop(); }, []);

  const show = (i) => { setAt((i + cards.length) % cards.length); setFlipped(false); };
  const toggleMode = (m) => { setMode(mode === m ? 'word' : m); setFlipped(false); };
  const flip = () => setFlipped(!flipped);
  useKeydown((e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight') show(at + 1);
    else if (e.key === 'ArrowLeft') show(at - 1);
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
  });

  const w = cards[at];
  const src = media[w.id];
  const picture = src && <img className="fc-pic" src={src} alt="" />;
  const word = <div className="big kr">{w.word}</div>;
  const meaning = <div className="big fc-mean">{w.meaning}</div>;
  const onlyPicture = mode === 'picture' && src;
  return createPortal(
    <div className="cl-fc open" role="dialog" aria-label="Flashcard" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="box">
        <div className="bar">
          <b>{`🃏 ${splitTitle(lesson.title).main}`}</b><span>{`${at + 1} / ${cards.length}`}</span>
          <button className="cl-btn icon" aria-label="Đóng" onClick={onClose}>✕</button>
        </div>
        {/* key: sang thẻ khác thì thay hẳn thẻ mới, không lật ngược để lộ đáp án */}
        <div key={`${w.id || w.word}-${mode}`} className={cx('card', flipped && 'flip')} onClick={flip}>
          <div className="inner">
            <div className="face">{picture}{mode === 'meaning' ? meaning : onlyPicture ? <div className="small">Đây là từ gì?</div> : word}</div>
            <div className="face back">
              {mode === 'meaning' ? word : onlyPicture ? <>{word}<div className="small fc-both">{w.meaning}</div></> : meaning}
              {w.ex_kr && <div className="small kr">{w.ex_kr}{w.ex_vn && <><br />{w.ex_vn}</>}</div>}
            </div>
          </div>
        </div>
        <div className="ctrl">
          <button className="cl-btn" onClick={() => show(at - 1)}>← Trước</button>
          <button className="cl-btn" onClick={() => speak(w.word)}>🔊 Nghe</button>
          <button className="cl-btn" onClick={flip}>↻ Lật</button>
          <button className="cl-btn" onClick={() => show(at + 1)}>Sau →</button>
        </div>
        <div className="ctrl">
          <button className="cl-btn" onClick={() => { setCards(shuffle(cards)); show(0); }}>🔀 Trộn thẻ</button>
          <button className={cx('cl-btn', mode === 'meaning' && 'on')} aria-pressed={mode === 'meaning'} onClick={() => toggleMode('meaning')}>⇄ Nghĩa trước</button>
          {lesson.words.some((x) => media[x.id]) && <button className={cx('cl-btn', mode === 'picture' && 'on')} aria-pressed={mode === 'picture'} onClick={() => toggleMode('picture')}>🖼 Chỉ xem ảnh</button>}
        </div>
        <div className="hint">Chạm vào thẻ để lật · phím ← → để chuyển · Space để lật · Esc để đóng</div>
      </div>
    </div>, document.body);
}
