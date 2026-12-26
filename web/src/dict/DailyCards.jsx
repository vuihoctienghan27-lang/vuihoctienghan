import { useRef, useState } from 'react';

// 10 từ mỗi ngày, lấy từ assets/js/vocab-daily.js
export default function DailyCards() {
  const [cards] = useState(() => window.getDailyVocab?.() || []);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const touchX = useRef(0);

  const go = (i) => { setIndex((i + cards.length) % cards.length); setFlipped(false); };
  const onTouchEnd = (e) => {
    const moved = touchX.current - e.changedTouches[0].clientX;
    if (Math.abs(moved) > 40) go(index + (moved > 0 ? 1 : -1));
  };
  if (!cards.length) return null;

  return (
    <>
      <div className="section-header">
        <h2 className="section-title"><span>🃏</span> Mỗi ngày 10 từ vựng</h2>
        <a href="vocab.html" className="section-more-link">Sổ từ vựng →</a>
      </div>
      <div className="fw-widget">
        <div className="fw-hdr">
          <div><div className="fw-hdr-title">Flashcard từ vựng hôm nay</div><div className="fw-hdr-sub">Nhấn vào thẻ để lật và xem nghĩa</div></div>
        </div>
        <div className="fw-body">
          <div className="fw-carousel" onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}>
            <div className="fw-track" style={{ transform: `translateX(-${index * 100}%)` }}>
              {cards.map((c, i) => (
                <div className="fw-card" key={c.word}>
                  <div className={`fw-card-inner${flipped && i === index ? ' flipped' : ''}`} onClick={() => setFlipped(!flipped)}>
                    <div className="fw-front"><div className="fw-hint">Nhấn để xem nghĩa</div><div className="fw-word">{c.word}</div></div>
                    <div className="fw-back"><div className="fw-meaning">{c.meaning}</div><div className="fw-ex-kr">{c.ex_kr}</div><div className="fw-ex-vn">{c.ex_vn}</div></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="fw-nav">
            <button className="fw-nav-btn" onClick={() => go(index - 1)}>◀ Trước</button>
            <div className="fw-dots">
              {cards.map((c, i) => <div key={c.word} className={`fw-dot${i === index ? ' active' : ''}`} onClick={() => go(i)} />)}
            </div>
            <button className="fw-nav-btn" onClick={() => go(index + 1)}>Tiếp ▶</button>
          </div>
        </div>
      </div>
    </>
  );
}
