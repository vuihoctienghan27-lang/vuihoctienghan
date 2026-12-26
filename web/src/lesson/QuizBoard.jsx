// Chim cánh cụt cầm bảng điểm khi khảo bài: lúc rảnh thì vẫy tay, bấm vào thì nhảy
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { quizFace } from './logic.js';
import { cx, replay } from './parts.jsx';
import penguin from './penguin.svg?raw';

const TIPS = ['Sẵn sàng chưa nè? 👀', 'Che tiếng Hàn rồi đoán thử nha!', 'Mình đang đếm điểm đây!', 'Nhớ đọc to từ vựng nhé 🗣', 'Từ nào khó thì ✗ để ôn lại!', 'Cố lên, sắp xong rồi! 💪'];
const POKED = ['Hihi, nhột quá! 😆', 'Mình là Cánh cụt khảo bài!', 'Ráng lên nè! 💖', 'Tick ✓ cho mình vui với!', 'Bạn học giỏi lắm đó ✨'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export default function QuizBoard({ score, last, onClose, onAskAgain }) {
  const { total, done, ok, no } = score;
  const finished = total > 0 && done === total;
  const { face, message } = quizFace(score, last);
  const [chat, setChat] = useState(null); // { text, mood: 'waving' | 'loving' }: câu nói thêm, tự hết
  const body = useRef(null);
  const sign = useRef(null);
  const timer = useRef(0);
  const markedAt = useRef(0);

  const say = (text, mood, ms) => {
    clearTimeout(timer.current);
    setChat({ text, mood });
    timer.current = setTimeout(() => setChat(null), ms);
  };
  const idle = useEffectEvent(() => {
    if (!finished && !chat && Date.now() - markedAt.current > 5000) say(pick(TIPS), 'waving', 2200);
  });
  useEffect(() => {
    const id = setInterval(() => idle(), 7000);
    return () => { clearInterval(id); clearTimeout(timer.current); };
  }, []);

  // Vừa chấm một từ (last rỗng = huỷ chấm hoặc khảo lại)
  const seen = useRef(done + ok * 1000);
  useEffect(() => {
    const now = done + ok * 1000;
    if (seen.current === now) return;
    seen.current = now;
    clearTimeout(timer.current);
    setChat(null);
    if (!last) return;
    markedAt.current = Date.now();
    body.current.classList.remove('hop', 'shake');
    replay(body.current, last === 'no' ? 'shake' : 'hop');
    replay(sign.current, 'bump');
  }, [done, ok, last]);

  const poke = (e) => {
    if (!e.target.closest('.qp-svg')) return;
    body.current.classList.remove('shake');
    replay(body.current, 'hop');
    say(pick(POKED), 'loving', 1800);
  };
  return createPortal(
    <div className={cx('cl-qboard open', `st-${face}`, finished && 'st-done', chat?.mood)}>
      <button className="qb-x" title="Tắt chế độ khảo bài" aria-label="Tắt chế độ khảo bài" onClick={onClose}>×</button>
      <div className="qb-pen" title="Bấm vào mình đi!" ref={body} onClick={poke}>
        <div className="qb-float" dangerouslySetInnerHTML={{ __html: penguin }} />
        <div className="qb-sign" ref={sign}><div className="qb-score"><b className="qb-ok">{ok}</b>{' / '}<span className="qb-done">{done}</span></div><div className="qb-lbl">từ đúng</div></div>
      </div>
      <div className="qb-msg">{chat?.text || message}</div>
      <div className="qb-prog"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <div className="qb-sub">{`Đã khảo ${done} / ${total} từ`}</div>
      <div className="qb-acts">
        <button disabled={!no} title="Che lại các từ bị ✗ để hỏi lần nữa" onClick={() => onAskAgain(true)}>↺ Khảo lại từ sai</button>
        <button disabled={!done} title="Xóa hết kết quả, che lại toàn bộ" onClick={() => onAskAgain(false)}>⟲ Khảo lại</button>
      </div>
    </div>, document.body);
}
