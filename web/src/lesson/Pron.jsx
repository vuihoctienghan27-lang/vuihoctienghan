// Phát âm: công thức · từ mẫu (thẻ lật) · luyện câu · hội thoại · hai trò luyện tập
// pron = { h: câu đã nghe, q: câu "Đọc thế nào?" đã đúng, l: số câu "Nghe & chọn" đúng nhiều nhất }, lưu trên máy
import { useState } from 'react';
import { shuffle } from '../shared/shuffle.js';
import { LISTEN_COUNT, exampleKind, isHangul, listenPool, markSounds, parseFormula, pronStats, quizText } from './logic.js';
import { PlayButton, Score, SlowButton, cx, useLesson } from './parts.jsx';
import { slowerRate, speak, stop, toggleSequence, usePlayer, useSpeaking } from './player.js';

export default function Pron({ pron, savePron }) {
  const { lesson } = useLesson();
  return (
    <>
      <Progress {...pronStats(lesson.pron, pron)} />
      {lesson.pron.map((p, i) => <Rule key={i} id={`p${i}`} rule={p} title={p.title || `Phát âm ${i + 1}`} savePron={savePron} />)}
    </>
  );
}

function Progress({ parts, got, all }) {
  const complete = got >= all;
  return (
    <div className={cx('pr-progress', complete && 'complete')}>
      <div className="pp-head">{complete ? '🏆 Hoàn thành phần phát âm của bài!' : <>{'📈 Tiến độ luyện phát âm · '}<b>{`${Math.round((got / all) * 100)}%`}</b></>}</div>
      <div className="pp-grid">
        {parts.filter((p) => p.all).map((p) => (
          <div key={p.label} className={cx('pp-item', p.got >= p.all && 'done')}>
            <div className="pp-top"><span>{`${p.icon} ${p.label}`}</span><b>{`${p.got}/${p.all}`}</b></div>
            <div className="pp-bar"><i style={{ width: `${Math.round((p.got / p.all) * 100)}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Lượt nói trong hội thoại "A — B": mỗi lượt một bóng thoại, cách đọc và nghĩa nằm ở lượt cuối
const turnsOf = (examples) => examples.flatMap((e) => {
  const turns = e.kr.split(/\s+—\s+/);
  return turns.map((text, t) => ({ e, text, t, only: turns.length === 1, last: t === turns.length - 1 }));
});

function Rule({ id, rule, title, savePron }) {
  const [flipped, setFlipped] = useState([]);
  const examples = rule.examples.map((e, i) => ({ ...e, i, kind: exampleKind(e) }));
  const words = examples.filter((e) => e.kind === 'w');
  const sentences = examples.filter((e) => e.kind === 's');
  const turns = turnsOf(examples.filter((e) => e.kind === 'd'));
  const idOf = (e, t = 0) => `${id}:${e.i}:${t}`;

  const hear = (e) => savePron((s) => ({ ...s, h: { ...s.h, [`${rule.id}:${e.i}`]: 1 } }));
  const say = (e, { t, text = e.kr, slow } = {}) => { hear(e); speak(text, { id: idOf(e, t), rate: slow ? slowerRate() : undefined }); };
  const slowButton = (e) => <button className="say slow" title="Nghe chậm" aria-label="Nghe chậm" onClick={(ev) => { ev.stopPropagation(); say(e, { slow: true }); }}>🐢</button>;
  // Theo thứ tự hiển thị; thẻ từ tự lật khi được đọc
  const playAll = () => toggleSequence(id, [
    ...words.map((e) => ({ id: idOf(e), text: e.kr, onStart: () => { hear(e); setFlipped((old) => (old.includes(e.i) ? old : [...old, e.i])); } })),
    ...sentences.map((e) => ({ id: idOf(e), text: e.kr, onStart: () => hear(e) })),
    ...turns.map(({ e, t, text }) => ({ id: idOf(e, t), text, onStart: () => hear(e) })),
  ]);
  const flip = (e) => { setFlipped(flipped.includes(e.i) ? flipped.filter((x) => x !== e.i) : [...flipped, e.i]); say(e); };

  return (
    <div className="cl-dlg cl-pron">
      <div className="head"><h3>{`🗣 ${title}`}</h3>{examples.length > 0 && <><PlayButton sequence={id} label="▶ Nghe tất cả" onClick={playAll} /><SlowButton /></>}</div>
      <Formula formula={rule.formula} />
      <RuleText text={rule.rule} />
      {words.length > 0 && (
        <Block title="🔤 Từ mẫu" hint="Chạm vào thẻ để lật: chữ viết ↔ cách đọc">
          <div className="pr-cards">{words.map((e) => <WordCard key={e.i} id={idOf(e)} example={e} flipped={flipped.includes(e.i)} onFlip={() => flip(e)}>{slowButton(e)}</WordCard>)}</div>
        </Block>
      )}
      {sentences.length > 0 && (
        <Block title="🗣 Luyện câu" hint="Chữ tô màu là chỗ đọc khác chữ viết">
          <div className="pr-rows">{sentences.map((e) => <Sentence key={e.i} id={idOf(e)} example={e} onSay={() => say(e)}>{slowButton(e)}</Sentence>)}</div>
        </Block>
      )}
      {turns.length > 0 && (
        <Block title="💬 Hội thoại" hint="Đọc theo vai A – B">
          <div className="cl-lines">{turns.map((turn, n) => <Turn key={n} id={idOf(turn.e, turn.t)} turn={turn} right={n % 2 === 1} onSay={() => say(turn.e, turn)} />)}</div>
        </Block>
      )}
      <ReadQuiz questions={rule.quiz} onRight={(i) => savePron((s) => ({ ...s, q: { ...s.q, [`${rule.id}:${i}`]: 1 } }))} />
      <ListenQuiz rule={rule} onScore={(n) => savePron((s) => ({ ...s, l: { ...s.l, [rule.id]: Math.max(n, s.l[rule.id] || 0) } }))} />
    </div>
  );
}

const Block = ({ title, hint, className, action, children }) => <div className={cx('pr-block', className)}><div className="pr-sub">{`${title} `}<span>{hint}</span>{action}</div>{children}</div>;

const CHIP = { op: 'pf-op', arrow: 'pf-arrow', tone: 'pf-tone' };
function Formula({ formula }) {
  const rows = parseFormula(formula);
  if (!rows.length) return null;
  return (
    <div className="pr-formula">
      {rows.map((row, i) => <div key={i} className="pf-row">{row.map((x, j) => <span key={j} className={CHIP[x.type] || cx('pf-chip', x.out && 'out', x.wide && 'wide')}>{x.text}</span>)}</div>)}
    </div>
  );
}

function RuleText({ text }) {
  const lines = String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return null;
  return <div className="pr-rule">{lines.map((s, i) => <div key={i} className={[...s].filter(isHangul).length > s.length * 0.4 ? 'kr rk' : 'rv'}>{s}</div>)}</div>;
}

const Marked = ({ parts }) => parts.map((p, i) => (p.changed ? [...p.text].map((c, j) => <b key={`${i}-${j}`} className="chg">{c}</b>) : p.text));

function WordCard({ id, example: e, flipped, onFlip, children }) {
  const [speaking, ref] = useSpeaking(id);
  const m = markSounds(e.kr, e.pr);
  return (
    <div ref={ref} className={cx('pr-card', flipped && 'flip', speaking && 'speaking')} tabIndex={0} role="button" aria-label={e.kr} onClick={onFlip}
      onKeyDown={(ev) => { if (ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); onFlip(); } }}>
      <div className="in">
        <div className="face front"><div className="tag">Chữ viết</div><div className="ko kr"><Marked parts={m.kr} /></div></div>
        <div className="face back"><div className="tag">Cách đọc</div><div className="pr kr">{e.pr ? <>[<Marked parts={m.pr} />]</> : e.kr}</div>{e.vi && <div className="vi">{e.vi}</div>}</div>
      </div>
      {children}
    </div>
  );
}

function Sentence({ id, example: e, onSay, children }) {
  const [speaking, ref] = useSpeaking(id);
  const m = markSounds(e.kr, e.pr);
  return (
    <div ref={ref} className={cx('row', speaking && 'speaking')}>
      <div className="btns"><button className="say" title="Nghe" aria-label="Nghe" onClick={onSay}>🔊</button>{children}</div>
      <div className="txt"><div className="ko kr"><Marked parts={m.kr} /></div>{e.pr && <div className="prn kr">[<Marked parts={m.pr} />]</div>}{e.vi && <div className="vi">{e.vi}</div>}</div>
    </div>
  );
}

function Turn({ id, turn: { e, text, only, last }, right, onSay }) {
  const [speaking, ref] = useSpeaking(id);
  const m = markSounds(e.kr, e.pr);
  return (
    <div ref={ref} className={cx('cl-line', right && 'r', speaking && 'speaking')}>
      <span className="cl-ava" style={{ background: right ? '#0ea5e9' : '#f97316' }}>{right ? 'B' : 'A'}</span>
      <div className="cl-bub">
        <button className="say" title="Nghe" aria-label="Nghe" onClick={onSay}>🔊</button>
        <div className="ko kr">{only ? <Marked parts={m.kr} /> : text}</div>
        {last && e.pr && <div className="prn kr">[<Marked parts={m.pr} />]</div>}
        {last && e.vi && <div className="vi">{e.vi}</div>}
      </div>
    </div>
  );
}

function ReadQuiz({ questions, onRight }) {
  const [picked, setPicked] = useState({});
  if (!questions.length) return null;
  const done = Object.keys(picked).length === questions.length;
  const ok = questions.filter((q, i) => picked[i] === q.answer).length;
  const pick = (i, k) => {
    setPicked({ ...picked, [i]: k });
    if (k === questions[i].answer) onRight(i);
    speak(quizText(questions[i].q));
  };
  return (
    <Block className="pr-rq" title="🧩 Đọc thế nào?" hint="Chọn cách đọc đúng">
      {questions.map((q, i) => {
        const pickedOne = picked[i];
        const answered = pickedOne !== undefined;
        const right = pickedOne === q.answer;
        return (
          <div key={i} className={cx('pq', answered && 'answered', answered && (right ? 'ok' : 'fail'))}>
            <div className="pq-q"><span className="kr">{q.q}</span>{q.qvi && <span className="qvi">{q.qvi}</span>}</div>
            <div className="pq-opts">{q.options.map((o, k) => <button key={k} disabled={answered} className={cx('pq-opt kr', answered && k === q.answer && 'correct', answered && !right && k === pickedOne && 'wrong')} onClick={() => pick(i, k)}>{o}</button>)}</div>
            <div className="pq-after"><b className="pq-res">{answered && (right ? '✅ Đúng!' : '❌ Chưa đúng')}</b><button className="say" title="Nghe cách đọc" aria-label="Nghe cách đọc" onClick={() => speak(quizText(q.q))}>🔊</button>{q.explain && <span>{`💡 ${q.explain}`}</span>}</div>
          </div>
        );
      })}
      {done && <Score ok={ok} total={questions.length} label="Đúng"><button className="cl-btn sm" onClick={() => setPicked({})}>↺ Làm lại</button></Score>}
    </Block>
  );
}

// Nghe từ đã biến âm rồi chọn cách viết đúng. Phải nghe trước khi chọn
function ListenQuiz({ rule, onScore }) {
  const draw = () => shuffle(listenPool(rule)).slice(0, LISTEN_COUNT).map((x) => ({ ...x, options: shuffle(x.options) }));
  const [round, setRound] = useState(() => ({ no: 0, questions: draw() }));
  const [picked, setPicked] = useState({});
  const { questions } = round;
  if (questions.length < 2) return null;
  const rightCount = (all) => questions.filter((q, i) => all[i] === q.text).length;
  const pick = (i, o) => {
    const next = { ...picked, [i]: o };
    setPicked(next);
    onScore(rightCount(next));
  };
  const again = () => { stop(); setPicked({}); setRound({ no: round.no + 1, questions: draw() }); };
  return (
    <Block className="pr-lq" title="👂 Nghe & chọn chữ viết" hint={<>Nghe cách đọc rồi chọn cách <b>viết</b> đúng — đừng để tai đánh lừa!</>} action={<button className="cl-btn sm" onClick={again}>🔄 Câu khác</button>}>
      {questions.map((q, i) => <ListenQuestion key={`${round.no}-${i}`} no={i + 1} id={`${rule.id}:lq${i}`} question={q} picked={picked[i]} onPick={(o) => pick(i, o)} />)}
      {Object.keys(picked).length === questions.length && <Score ok={rightCount(picked)} total={questions.length} label="Nghe đúng" />}
    </Block>
  );
}

function ListenQuestion({ no, id, question: q, picked, onPick }) {
  const playing = usePlayer().item === id;
  const [heard, setHeard] = useState(false);
  const [nudge, setNudge] = useState(false); // nhắc bấm nghe trước
  const answered = picked !== undefined;
  const choose = (o) => {
    if (heard) { onPick(o); return; }
    setNudge(true);
    setTimeout(() => setNudge(false), 700);
  };
  return (
    <div className={cx('lq', answered && 'answered')}>
      <button className={cx('lq-play', playing && 'playing', nudge && 'nudge')} title="Nghe" aria-label={`Nghe câu ${no}`} onClick={() => { setHeard(true); speak(q.text, { id }); }}>▶</button>
      <div className="lq-main">
        <div className="lq-opts">{q.options.map((o) => <button key={o} disabled={answered} className={cx('lq-opt kr', answered && o === q.text && 'correct', answered && o === picked && o !== q.text && 'wrong')} onClick={() => choose(o)}>{o}</button>)}</div>
        <div className="lq-ex">{'✍️ Viết '}<b className="kr">{q.text}</b>{' nhưng đọc là '}<b className="kr">{`[${q.said}]`}</b></div>
      </div>
    </div>
  );
}
