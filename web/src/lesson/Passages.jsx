// Tab Đọc và tab Văn hóa: đoạn văn song ngữ, nghe từng câu hoặc cả bài
import { useState } from 'react';
import { ChoiceQuiz, Credits, Empty, Korean, Picture, PlayButton, SlowButton, ViButton, cx, useLesson } from './parts.jsx';
import { speak, toggleSequence, useSpeaking } from './player.js';

export function Reading() {
  const { cur, lesson } = useLesson();
  return lesson.reading.map((r, i) => (
    <Passage key={i} id={`r${i}`} className="cl-read" title={`📖 ${r.title || `Bài đọc ${i + 1}`}`} picture={<Picture id={r.id} className="cl-rimg" />} lines={r.lines} tag>
      <ChoiceQuiz questions={r.questions} />
      {r.task && <Writing task={r.task} translation={r.taskVi} storageKey={`clw_${cur.id}_${lesson.id}_${r.id || i}`} />}
    </Passage>
  ));
}

export function Culture() {
  const { lesson: { culture } } = useLesson();
  const titleOf = (c, i) => c.title || `Văn hóa ${i + 1}`;
  if (!culture.length) return <Empty icon="🏮">Bài này chưa có phần văn hóa.</Empty>;
  return (
    <>
      {culture.map((c, i) => <Passage key={i} id={`c${i}`} className="cl-cult" title={`🏮 ${titleOf(c, i)}`} picture={<Picture id={c.id} className="cl-cimg" />} lines={c.lines} />)}
      <Credits items={culture.map((c, i) => ({ id: c.id, label: titleOf(c, i) }))} />
    </>
  );
}

// tag: tô từ vựng của bài
function Passage({ id, className, title, picture, lines, tag = false, children }) {
  const [vi, setVi] = useState(true);
  const korean = lines.flatMap((l, i) => (l.kr ? [{ id: `${id}:${i}`, text: l.kr }] : []));
  const canHide = lines.some((l) => l.vi) && (tag || korean.length > 0);
  return (
    <div className={cx('cl-dlg', className, !vi && 'no-vi')}>
      <div className="head">
        <h3 className="kr">{title}</h3>
        {korean.length > 0 && <><PlayButton sequence={id} label="▶ Nghe cả bài" primary={tag} onClick={() => toggleSequence(id, korean, { gap: 300 })} /><SlowButton /></>}
        {canHide && <ViButton on={vi} onToggle={() => setVi(!vi)} />}
      </div>
      {picture}
      <div className="cl-pass">{lines.map((l, i) => <Paragraph key={i} id={`${id}:${i}`} line={l} tag={tag} />)}</div>
      {children}
    </div>
  );
}

function Paragraph({ id, line, tag }) {
  const [speaking, ref] = useSpeaking(id);
  return (
    <div ref={ref} className={cx('cl-para', speaking && 'speaking')}>
      {line.kr && <div className="ko kr">{tag ? <Korean text={line.kr} /> : line.kr}{' '}<button className="say" title="Nghe câu này" aria-label="Nghe câu này" onClick={() => speak(line.kr, { id })}>🔊</button></div>}
      {line.vi && <div className="vi">{line.vi}</div>}
    </div>
  );
}

const Lines = ({ text }) => text.split('\n').map((t, i) => <span key={i}>{i > 0 && <br />}{t}</span>);

function Writing({ task, translation, storageKey }) {
  const [text, setText] = useState(() => { try { return localStorage.getItem(storageKey) || ''; } catch { return ''; } });
  const write = (value) => {
    setText(value);
    try { localStorage.setItem(storageKey, value); } catch { /* không lưu được thì thôi */ }
  };
  return (
    <div className="cl-task">
      <div className="t">✍️ Luyện viết</div>
      <div className="kr"><Lines text={task} /></div>
      {translation && <div className="vi"><Lines text={translation} /></div>}
      <textarea className="kr" rows={5} placeholder="Viết bài của bạn ở đây (tự lưu trên máy này)…" value={text} onChange={(e) => write(e.target.value)} />
      <div className="cnt">{`${text.replace(/\s/g, '').length} chữ`}</div>
    </div>
  );
}
