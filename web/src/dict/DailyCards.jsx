import { useRef, useState } from 'react';

// 10 từ mỗi ngày, lấy từ assets/js/vocab-daily.js. compact: đang xem kết quả tra thì thu lại một dòng
export default function DailyCards({ compact }) {
  const [cards] = useState(() => window.getDailyVocab?.() || []);
  const [opened, setOpened] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const touchX = useRef(0);

  const go = (i) => { setIndex((i + cards.length) % cards.length); setFlipped(false); };
  const onTouchEnd = (e) => {
    const moved = touchX.current - e.changedTouches[0].clientX;
    if (Math.abs(moved) > 40) go(index + (moved > 0 ? 1 : -1));
  };
  if (!cards.length) return null;
  const card = cards[index];

  if (compact && !opened) {
    return (
      <section className="dw closed">
        <div className="dw-head"><h2>Mỗi ngày 10 từ vựng</h2><button className="d-link" aria-expanded="false" onClick={() => setOpened(true)}>Mở thẻ</button></div>
      </section>
    );
  }
  return (
    <section className="dw">
      <div className="dw-head"><h2>Mỗi ngày 10 từ vựng</h2><a className="d-link" href="vocab.html">Mở sổ từ vựng</a></div>
      <button
        className={`dw-card${flipped ? ' back' : ''}`} onClick={() => setFlipped(!flipped)}
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}
      >
        {flipped
          ? <><strong>{card.meaning}</strong><span>{card.ex_kr}</span><small>{card.ex_vn}</small></>
          : <><strong lang="ko">{card.word}</strong><small>Nhấn để xem nghĩa</small></>}
      </button>
      <div className="dw-nav">
        <button className="d-link" onClick={() => go(index - 1)}>Từ trước</button>
        <span>{`${index + 1}/${cards.length}`}</span>
        <button className="d-link" onClick={() => go(index + 1)}>Từ tiếp</button>
      </div>
    </section>
  );
}
