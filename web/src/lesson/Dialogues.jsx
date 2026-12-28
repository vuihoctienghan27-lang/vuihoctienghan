import { useRef, useState } from 'react';
import { speakersOf } from './logic.js';
import { Credits, Empty, Korean, Picture, PlayButton, SlowButton, cx, useLesson } from './parts.jsx';
import { speak, toggleSequence, useSpeaking } from './player.js';

const COLORS = ['#6366f1', '#0ea5e9', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6'];

export const sideOf = (speakers, s) => (!s ? 'n' : speakers.indexOf(s) % 2 === 1 ? 'r' : 'l');
export const Avatar = ({ speakers, name }) => (name ? <span className="cl-ava" style={{ background: COLORS[speakers.indexOf(name) % COLORS.length] }}>{name.slice(0, 2)}</span> : null);

export default function Dialogues() {
  const { lesson: { dialogues } } = useLesson();
  if (!dialogues.length) return <Empty icon="💬">Bài này chưa có hội thoại.<br /><small>Giáo viên có thể thêm ở tab “💬 Hội thoại” trong trang soạn giáo trình.</small></Empty>;
  return (
    <>
      {dialogues.map((d, i) => <Dialogue key={i} id={`d${i}`} dialogue={d} title={d.title || `Hội thoại ${i + 1}`} />)}
      <Credits items={dialogues.map((d, i) => ({ id: d.id, label: d.title || `Hội thoại ${i + 1}` }))} />
    </>
  );
}

function Dialogue({ id, dialogue, title }) {
  const { lines } = dialogue;
  const speakers = speakersOf(lines);
  const translated = lines.flatMap((l, i) => (l.vi ? [i] : []));
  const [vi, setVi] = useState([]); // câu đang hiện bản dịch, ẩn sẵn như tab Nghe
  const allVi = vi.length === translated.length;
  const [role, setRole] = useState(''); // vai người học tự nói
  const [shown, setShown] = useState([]); // câu của vai đó đã hiện
  const roleNow = useRef(''); // đổi vai khi đang nghe thì câu sau theo vai mới
  const pickRole = (name) => { roleNow.current = name; setRole(name); setShown([]); };
  const show = (i) => setShown((old) => (old.includes(i) ? old : [...old, i]));

  const play = () => toggleSequence(id, lines.map((l, i) => ({ id: `${id}:${i}`, text: l.kr, speaker: l.s })), {
    yourTurn: (i) => !!roleNow.current && lines[i].s === roleNow.current,
    onYourTurnEnd: show,
  });
  return (
    <div className="cl-dlg cl-talk">
      <div className="head">
        <h3 className="kr">{`💬 ${title}`}</h3>
        <PlayButton sequence={id} label="▶ Nghe cả đoạn" onClick={play} /><SlowButton />
        {translated.length > 0 && <button className={cx('cl-btn', allVi && 'on')} onClick={() => setVi(allVi ? [] : translated)}>{allVi ? '🙈 Ẩn bản dịch' : '🇻🇳 Hiện bản dịch'}</button>}
        {speakers.length > 0 && (
          <select aria-label="Luyện vai" value={role} onChange={(e) => pickRole(e.target.value)}>
            <option value="">🎭 Luyện vai: tắt</option>
            {speakers.map((s) => <option key={s} value={s}>{`🎤 Tôi đóng vai ${s}`}</option>)}
          </select>
        )}
      </div>
      <Picture id={dialogue.id} className="scene" />
      {dialogue.audio && <audio controls preload="none" src={dialogue.audio} />}
      <div className="cl-lines">
        {lines.map((l, i) => {
          const mine = !!role && l.s === role;
          return (
            <Line key={i} id={`${id}:${i}`} line={l} speakers={speakers} no={i + 1} mine={mine} revealed={shown.includes(i)}
              showVi={vi.includes(i)} onVi={() => setVi(vi.includes(i) ? vi.filter((x) => x !== i) : [...vi, i])}
              onToggle={mine ? () => setShown(shown.includes(i) ? shown.filter((x) => x !== i) : [...shown, i]) : undefined} />
          );
        })}
      </div>
    </div>
  );
}

function Line({ id, no, line, speakers, mine, revealed, showVi, onVi, onToggle }) {
  const [speaking, ref] = useSpeaking(id);
  return (
    <div ref={ref} className={cx('cl-line', sideOf(speakers, line.s), speaking && 'speaking', mine && 'mine', mine && revealed && 'reveal', showVi && 'show-vi')} onClick={onToggle}>
      <Avatar speakers={speakers} name={line.s} />
      <div className="cl-bub">
        {line.s && <div className="who">{line.s}</div>}
        <div className="ko kr"><Korean text={line.kr} /></div>
        <div className="mask">🎤 Lượt của bạn — nói xong chạm để xem</div>
        {line.vi && <><div className="vi">{line.vi}</div><button className={cx('cl-vi-btn', showVi && 'on')} title="Xem / ẩn bản dịch" aria-label={`Bản dịch câu ${no}`} aria-expanded={showVi} onClick={(e) => { e.stopPropagation(); onVi(); }}>Dịch</button></>}
        <button className="say" title="Nghe câu này" aria-label="Nghe câu này" onClick={(e) => { e.stopPropagation(); speak(line.kr, { id, speaker: line.s }); }}>🔊</button>
      </div>
    </div>
  );
}
