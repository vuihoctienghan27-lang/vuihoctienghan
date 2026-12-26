// Nghe → trả lời câu hỏi → mở lời thoại để đối chiếu.
// Lời thoại thu gọn sẵn; chữ Hàn làm mờ và bản dịch ẩn cho tới khi bấm vào từng câu (hoặc nút mở hết).
import { useState } from 'react';
import { speakersOf } from './logic.js';
import { ChoiceQuiz, Empty, Korean, Picture, PlayButton, SlowButton, cx, useLesson } from './parts.jsx';
import { speak, toggleSequence, useSpeaking } from './player.js';
import { Avatar, sideOf } from './Dialogues.jsx';

export default function Listening() {
  const { lesson: { listening } } = useLesson();
  if (!listening.length) return <Empty icon="🎧">Bài này chưa có bài nghe.<br /><small>Giáo viên có thể thêm ở tab “🎧 Nghe” trong trang soạn giáo trình.</small></Empty>;
  return listening.map((d, i) => <Track key={i} id={`l${i}`} track={d} title={d.title || `Bài nghe ${i + 1}`} />);
}

function Track({ id, track, title }) {
  const { lines, questions, audio } = track;
  const speakers = speakersOf(lines);
  const [open, setOpen] = useState(false);
  const play = () => toggleSequence(id, lines.map((l, i) => ({ id: `${id}:${i}`, text: l.kr, speaker: l.s })));
  return (
    <div className={cx('cl-dlg cl-lis', !open && 'lines-closed')}>
      <div className="head">
        <h3 className="kr">{`🎧 ${title}`}</h3>
        {!audio && lines.length > 0 && <PlayButton sequence={id} label="▶ Nghe cả đoạn" onClick={play} />}
        {(audio || lines.length > 0) && <SlowButton />}
        {lines.length > 0 && <button className={cx('cl-btn', open && 'on')} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '🔼 Ẩn câu thoại' : `📜 Câu thoại (${lines.length})`}</button>}
      </div>
      {audio && <audio controls preload="none" src={audio} />}
      <Picture id={track.id} className="cl-rimg" />
      <ChoiceQuiz questions={questions} />
      {lines.length > 0 && <Script id={id} lines={lines} speakers={speakers} />}
    </div>
  );
}

function Script({ id, lines, speakers }) {
  const all = lines.map((_, i) => i);
  const translated = all.filter((i) => lines[i].vi);
  const [ko, setKo] = useState([]); // câu đang hiện rõ chữ Hàn
  const [vi, setVi] = useState([]); // câu đang hiện bản dịch
  const flip = (list, i) => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i]);
  const allKo = ko.length === all.length;
  const allVi = vi.length === translated.length;
  return (
    <div className="cl-lis-script">
      <div className="cl-lis-tools">
        <span className="lbl">Nghe từng câu · bấm vào câu để xem rõ</span>
        <button className={cx('cl-btn', allKo && 'on')} onClick={() => setKo(allKo ? [] : all)}>{allKo ? '🙈 Làm mờ chữ Hàn' : '👁 Hiện chữ Hàn'}</button>
        {translated.length > 0 && <button className={cx('cl-btn', allVi && 'on')} onClick={() => setVi(allVi ? [] : translated)}>{allVi ? '🙈 Ẩn bản dịch' : '🇻🇳 Hiện bản dịch'}</button>}
      </div>
      <div className="cl-lines">
        {lines.map((l, i) => (
          <Line key={i} id={`${id}:${i}`} no={i + 1} line={l} speakers={speakers} showKo={ko.includes(i)} showVi={vi.includes(i)} onKo={() => setKo(flip(ko, i))} onVi={() => setVi(flip(vi, i))} />
        ))}
      </div>
    </div>
  );
}

function Line({ id, no, line, speakers, showKo, showVi, onKo, onVi }) {
  const [speaking, ref] = useSpeaking(id, { follow: false });
  return (
    <div ref={ref} className={cx('cl-line', sideOf(speakers, line.s), speaking && 'speaking', showKo && 'show-ko', showVi && 'show-vi')}>
      <Avatar speakers={speakers} name={line.s} />
      <div className="cl-bub">
        <div className="cl-lis-top">
          {line.s && <span className="who">{line.s}</span>}
          <button className="say" title="Nghe câu này" aria-label={`Nghe câu ${no}`} onClick={() => speak(line.kr, { id, speaker: line.s })}>{`🔊 Câu ${no}`}</button>
        </div>
        <div className="ko kr" title="Bấm để xem rõ / làm mờ" onClick={onKo}><Korean text={line.kr} openable={showKo} /></div>
        {line.vi && <><div className="vi">{line.vi}</div><button className={cx('cl-vi-btn', showVi && 'on')} title="Xem / ẩn bản dịch" aria-label={`Bản dịch câu ${no}`} onClick={onVi}>Dịch</button></>}
      </div>
    </div>
  );
}
