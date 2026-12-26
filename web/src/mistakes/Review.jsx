import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, Tile } from '../shared/icons.jsx';
import { useKeydown } from '../shared/useKeydown.js';
import { isFillCorrect, sourceOf, willMaster } from './logic.js';
import { AnswerBox, Explanation, Options, Question, SourceBadge, StreakPill } from './parts.jsx';

// Một buổi ôn. queue được chốt lúc bấm "Ôn tập", không đổi khi dữ liệu cập nhật giữa chừng.
export default function Review({ queue, onAnswer, onClose, onDone }) {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ right: 0, mastered: 0 });
  const [result, setResult] = useState(null); // null = chưa trả lời, true / false = đúng / sai
  const item = queue[index];
  const last = index === queue.length - 1;

  const answer = (ok) => {
    if (result !== null) return;
    setResult(ok);
    if (ok) setScore((s) => ({ right: s.right + 1, mastered: s.mastered + (willMaster(item) ? 1 : 0) }));
    onAnswer(item, ok);
  };
  const next = () => {
    if (last) { onDone({ ...score, total: queue.length }); return; }
    setIndex(index + 1);
    setResult(null);
  };

  useKeydown((e) => { if (e.key === 'Escape') onClose(); });

  // Gắn thẳng vào body: khung kính mờ (backdrop-filter) của trang sẽ nhốt phần tử position: fixed
  return createPortal(
    <div className="mk-review lx">
      <div className="mk-review-box" role="dialog" aria-modal="true" aria-label="Ôn tập câu sai">
        <div className="mk-review-head">
          <span className="lx-bstat mk-review-ic"><Icon name="notebook" /></span>
          <div className="mk-rt">
            <b>Ôn tập câu sai</b>
            <span>{`Câu ${index + 1} / ${queue.length} · phím 1–4 để chọn nhanh`}</span>
            <div className="mk-review-bar"><div style={{ width: `${Math.round((index / queue.length) * 100)}%` }} /></div>
          </div>
          <button className="lx-btn lx-icon-btn mk-close" title="Thoát (Esc)" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="mk-review-body" key={item.id}>
          <div className="mk-review-meta">
            <SourceBadge source={sourceOf(item)} />
            {item.refName && <span className="mk-ref">{item.refName}</span>}
            <span className="mk-pill red"><Icon name="x" />{`Đã sai ${item.wrongCount || 1} lần`}</span>
            <StreakPill item={item} />
          </div>
          <Question item={item}>
            {item.type === 'fill' ? <FillAnswer item={item} onAnswer={answer} /> : <ChoiceAnswer item={item} onAnswer={answer} />}
            {result !== null && <Explanation item={item} />}
          </Question>
        </div>
        <div className="mk-review-foot">
          <Feedback result={result} item={item} />
          {result !== null && <NextButton last={last} onClick={next} />}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ChoiceAnswer({ item, onAnswer }) {
  const [picked, setPicked] = useState(null);
  const pick = (i) => {
    if (picked !== null) return;
    setPicked(i);
    onAnswer(i === item.correctIndex);
  };
  useKeydown((e) => {
    const i = Number(e.key) - 1;
    if (i >= 0 && i < 4 && i < (item.options || []).length) pick(i);
  });
  return <Options item={item} picked={picked} revealed={picked !== null} onPick={pick} />;
}

function FillAnswer({ item, onAnswer }) {
  const [text, setText] = useState('');
  const [ok, setOk] = useState(null);
  const input = useRef(null);
  useEffect(() => input.current.focus(), []);

  const check = () => {
    if (!text.trim() || ok !== null) return;
    const correct = isFillCorrect(item, text);
    setOk(correct);
    onAnswer(correct);
  };
  return (
    <>
      <div className="mk-fill">
        <input
          ref={input} type="text" className="lx-input" placeholder="Nhập đáp án…" autoComplete="off"
          value={text} readOnly={ok !== null} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // isComposing: Enter lúc bộ gõ tiếng Hàn đang ghép chữ chỉ để chốt chữ, chưa phải nộp
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); }
          }}
          style={ok === null ? undefined : { borderColor: ok ? '#34d399' : '#fb7185' }}
        />
        <button className="lx-btn lx-btn-primary" disabled={ok !== null} onClick={check}>Kiểm tra</button>
      </div>
      {ok === false && <div className="mk-fill-answer"><AnswerBox item={item} /></div>}
    </>
  );
}

function Feedback({ result, item }) {
  if (result === null) return <span className="mk-feedback" />;
  if (!result) return <span className="mk-feedback no"><Tile name="x" tone="coral" />Chưa đúng — xem lời giải bên dưới.</span>;
  return (
    <span className="mk-feedback ok">
      <Tile name="check" tone="green" />
      {willMaster(item) ? 'Chính xác — đã thuộc câu này!' : 'Chính xác! Đúng thêm 1 lần là thuộc.'}
    </span>
  );
}

function NextButton({ last, onClick }) {
  const button = useRef(null);
  useEffect(() => button.current.focus(), []); // Enter để sang câu tiếp
  return <button ref={button} className="lx-btn lx-btn-primary" onClick={onClick}>{last ? 'Xem kết quả' : 'Câu tiếp'}<Icon name="arrow" /></button>;
}
