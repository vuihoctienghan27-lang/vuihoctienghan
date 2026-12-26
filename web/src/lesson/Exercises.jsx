// Bài tập của sách bài tập. work = { ok: { 'bài:câu': 1 }, v: { 'bài:câu': đáp án đã làm } }, lưu trên máy
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useKeydown } from '../shared/useKeydown.js';
import { answersOf, checkBlanks, exerciseStats, imageIds, isGraded, isRightOption, isShort, optionsOf, rightOption, splitNumber } from './logic.js';
import { Picture, cx, replay, useLesson } from './parts.jsx';
import { speak } from './player.js';

const partOf = (e) => e.part || 'Bài tập';
const without = (map, keys) => Object.fromEntries(Object.entries(map).filter(([k]) => !keys.includes(k)));

export default function Exercises({ work, saveWork }) {
  const { lesson: { exercises } } = useLesson();
  const [zoom, setZoom] = useState(null);
  const parts = [...new Set(exercises.map(partOf))];
  const heads = useRef({});
  return (
    <>
      <Progress {...exerciseStats(exercises, work.ok)}>
        {parts.length > 1 && <div className="ex-jump">{parts.map((p) => <button key={p} type="button" className="cl-btn" onClick={() => heads.current[p].scrollIntoView({ behavior: 'smooth', block: 'start' })}>{p}</button>)}</div>}
      </Progress>
      {exercises.map((e, i) => {
        const before = exercises[i - 1];
        const newPart = !before || partOf(before) !== partOf(e);
        return (
          <div key={e.id} className="ex-group">
            {newPart && <h2 className="ex-part kr" ref={(el) => { heads.current[partOf(e)] ??= el; }}>{partOf(e)}</h2>}
            {e.sub && (newPart || before.sub !== e.sub) && <h3 className="ex-sub kr">{`📗 ${e.sub}`}</h3>}
            <Exercise exercise={e} name={e.no || `Bài ${i + 1}`} work={work} saveWork={saveWork} onZoom={setZoom} />
          </div>
        );
      })}
      {zoom && <Zoom src={zoom} onClose={() => setZoom(null)} />}
    </>
  );
}

function Progress({ got, all, children }) {
  const complete = all > 0 && got >= all;
  return (
    <div className={cx('pr-progress ex-progress', complete && 'complete')}>
      <div className="pp-head">{complete ? '🏆 Hoàn thành toàn bộ bài tập của bài!' : <>{'📝 Bài tập của bài · đúng '}<b>{`${got}/${all}`}</b>{' câu'}</>}</div>
      <div className="pp-bar"><i style={{ width: `${all ? Math.round((got / all) * 100) : 0}%` }} /></div>
      {children}
    </div>
  );
}

function Exercise({ exercise: e, name, work, saveWork, onZoom }) {
  const keyOf = (k) => `${e.id}:${k}`;
  const savedBlanks = () => e.items.map((_, k) => (Array.isArray(work.v[keyOf(k)]) ? work.v[keyOf(k)] : []));
  const [typed, setTyped] = useState(savedBlanks); // chữ đang gõ ở bài điền, chỉ lưu khi bấm Kiểm tra
  const [checks, setChecks] = useState({}); // { câu: [ô đúng / sai, null = vừa sửa] }
  const [answers, setAnswers] = useState(false);
  const [note, setNote] = useState(null); // { text, tone }
  const graded = isGraded(e);
  const count = e.items.filter((_, k) => work.ok[keyOf(k)]).length;
  const finished = graded && count === e.items.length;

  const saveItem = (k, value, right) => saveWork((w) => ({
    v: { ...w.v, [keyOf(k)]: value },
    ok: right ? { ...w.ok, [keyOf(k)]: 1 } : without(w.ok, [keyOf(k)]),
  }));
  const type = (k, j, value) => {
    setTyped(typed.map((row, i) => (i === k ? Object.assign([...row], { [j]: value }) : row)));
    if (checks[k]) setChecks({ ...checks, [k]: checks[k].map((r, i) => (i === j ? null : r)) });
  };
  const check = () => {
    const next = {};
    const values = e.items.map((item, k) => Array.from({ length: blanksOf(item) }, (_, j) => typed[k][j] || ''));
    e.items.forEach((item, k) => { if (values[k].some((v) => v.trim())) next[k] = checkBlanks(item, values[k]); });
    const rightOnes = Object.keys(next).filter((k) => next[k].every(Boolean));
    setChecks(next);
    saveWork((w) => ({
      v: { ...w.v, ...Object.fromEntries(values.map((v, k) => [keyOf(k), v])) },
      ok: { ...without(w.ok, e.items.map((_, k) => keyOf(k))), ...Object.fromEntries(rightOnes.map((k) => [keyOf(k), 1])) },
    }));
    if (!Object.keys(next).length) setNote({ text: 'Hãy điền câu trả lời trước nhé.', tone: 'warn' });
    else if (rightOnes.length === e.items.length) setNote({ text: '🎉 Chính xác tất cả!', tone: 'ok' });
    else setNote({ text: `Đúng ${rightOnes.length}/${e.items.length} câu — sửa ô đỏ rồi kiểm tra lại.`, tone: 'warn' });
  };
  const reset = () => {
    const keys = e.items.map((_, k) => keyOf(k));
    saveWork((w) => ({ ok: without(w.ok, keys), v: without(w.v, keys) }));
    setTyped(e.items.map(() => []));
    setChecks({});
    setAnswers(false);
    setNote(null);
  };
  // Enter: sang ô kế tiếp, hết ô thì kiểm tra
  const onEnter = (ev) => {
    if (ev.key !== 'Enter' || ev.nativeEvent.isComposing || !ev.target.matches('.ex-in')) return;
    ev.preventDefault();
    const inputs = [...ev.currentTarget.querySelectorAll('.ex-in')];
    const following = inputs[inputs.indexOf(ev.target) + 1];
    if (following) following.focus(); else check();
  };

  return (
    <div className={cx('ex-card', finished && 'done')}>
      <div className="ex-head">
        <span className="ex-no kr">{name}</span>
        <div className="ex-title"><b className="kr">{e.kr}</b>{e.vi && <small>{e.vi}</small>}</div>
        <span className={cx('ex-pill', !graded && 'free')}>{!graded ? 'Tự luyện' : finished ? '✓ Xong' : `${count}/${e.items.length}`}</span>
      </div>
      {e.ex && <div className="ex-example"><span className="lb">[보기]</span> <span className="kr">{e.ex}</span></div>}
      <div className="ex-body">
        <div className="ex-pics">{imageIds(e).map((id) => <Picture key={id} id={id} className="ex-img" onZoom={onZoom} />)}</div>
        <div className={cx('ex-items', isShort(e) && 'short')} onKeyDown={onEnter}>
          {e.items.map((item, k) => {
            const { no, text } = splitNumber(item.q, k);
            const saved = work.v[keyOf(k)];
            const common = {
              no, text, item, ok: !!work.ok[keyOf(k)], answers,
              lead: <>{item.p && <Picture id={`${e.id}_i${k + 1}`} className="ex-img ex-ithumb" onZoom={onZoom} />}{item.t && <button type="button" className="ex-say" title="Nghe câu" aria-label="Nghe câu" onClick={() => speak(item.t)}>🔊</button>}</>,
            };
            if (e.kind === 'fill') return <Fill key={k} {...common} values={typed[k]} check={checks[k]} onType={(j, v) => type(k, j, v)} />;
            if (e.kind === 'free') return <Free key={k} {...common} value={saved || ''} onWrite={(v) => saveItem(k, v, false)} />;
            return <Choose key={k} {...common} exercise={e} picked={saved} onPick={(o) => saveItem(k, o, isRightOption(e, item, o))} />;
          })}
        </div>
      </div>
      {graded && (
        <div className="ex-foot">
          {e.kind === 'fill' && <button type="button" className="cl-btn pri" onClick={check}>✅ Kiểm tra</button>}
          <button type="button" className="cl-btn" onClick={() => { setAnswers(true); setNote({ text: 'Đáp án hiện bên dưới mỗi câu (không tính điểm).' }); }}>👀 Xem đáp án</button>
          <button type="button" className="cl-btn" onClick={reset}>↺ Làm lại</button>
          <span className={cx('ex-res', note?.tone)}>{note?.text}</span>
        </div>
      )}
    </div>
  );
}

const blanksOf = (item) => Math.max(1, String(item.q).split('___').length - 1);
const widthOf = (chars) => `${Math.min(chars * 1.05 + 1.4, 30).toFixed(2)}em`; // chữ Hàn ≈ 1em

function Fill({ no, text, item, ok, answers, lead, values, check, onType }) {
  const parts = text.split('___');
  const wrong = check?.some((r) => r === false);
  const input = (j, className, style) => (
    <input className={cx('ex-in kr', className, check?.[j] === true && 'right', check?.[j] === false && 'wrong')} style={style} autoComplete="off" spellCheck={false} aria-label={`Chỗ trống ${j + 1}`} value={values[j] || ''} onChange={(e) => onType(j, e.target.value)} />
  );
  return (
    <div className={cx('ex-it', ok && 'ok', wrong && 'bad')}>
      <span className="ex-n">{no}</span>
      <div className="ex-q">
        {lead}
        {parts.map((p, j) => {
          const longest = Math.max(2, ...answersOf(item.a?.[j]).map((x) => [...x].length));
          return (
            <span key={j} className="ex-seg"><span className="kr">{p}</span>{j < parts.length - 1 && input(j, longest > 10 && 'wide', { '--w': widthOf(Math.max(longest, [...(values[j] || '')].length)) })}</span>
          );
        })}
        {parts.length === 1 && input(0, 'wide')}
      </div>
      <span className="ex-mark">{ok ? '✓' : wrong ? '✗' : ''}</span>
      {answers && <div className="ex-ans">{'💡 '}{(item.a || []).map((a, j) => <span key={j}>{j > 0 && ' · '}<b className="kr">{answersOf(a)[0]}</b></span>)}</div>}
    </div>
  );
}

const Free = ({ no, text, item, lead, value, onWrite }) => (
  <div className="ex-it free">
    <span className="ex-n">{no}</span>
    <div className="ex-q">
      {lead}<span className="kr">{text}</span>
      <textarea className="ex-free kr" rows={2} placeholder="Viết câu trả lời của bạn…" value={value} onChange={(e) => onWrite(e.target.value)} />
      {item.a && <details className="ex-sample"><summary>💡 Câu trả lời mẫu</summary><div className="kr">{item.a}</div></details>}
    </div>
  </div>
);

// Chọn / nối: bấm là chấm ngay
function Choose({ no, text, item, ok, answers, lead, exercise, picked, onPick }) {
  const row = useRef(null);
  const [misses, setMisses] = useState(0);
  useEffect(() => { if (misses) replay(row.current, 'nudge'); }, [misses]);
  const options = optionsOf(exercise, item);
  const answered = picked != null;
  const slot = <span className="ex-slot kr">{options[picked] ?? '\u00a0'}</span>;
  const parts = text.split('___');
  const isMatch = exercise.kind === 'match';
  return (
    <div ref={row} className={cx('ex-it pick', ok ? 'ok' : answered && 'bad')}>
      <span className="ex-n">{no}</span>
      <div className="ex-q">
        {lead}
        <span className="kr">
          {parts.map((p, j) => <span key={j}>{j > 0 && slot}{p}</span>)}
          {parts.length === 1 && isMatch && <>{text && ' → '}{slot}</>}
        </span>
        <div className="ex-opts">
          {options.map((o, i) => (
            <button key={i} type="button" className={cx('ex-opt kr', picked === i && (ok ? 'right' : 'wrong'), answers && i === rightOption(exercise, item) && 'reveal')}
              onClick={() => { onPick(i); if (!isRightOption(exercise, item, i)) setMisses(misses + 1); }}>{o}</button>
          ))}
        </div>
      </div>
      <span className="ex-mark">{ok ? '✓' : answered ? '✗' : ''}</span>
    </div>
  );
}

function Zoom({ src, onClose }) {
  useKeydown((e) => { if (e.key === 'Escape') onClose(); });
  return createPortal(<div className="ex-zoom" onClick={onClose}><img src={src} alt="" /><button type="button" aria-label="Đóng">✕</button></div>, document.body);
}
