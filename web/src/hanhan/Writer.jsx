import { useEffect, useRef, useState } from 'react';
import { celebrate, loadScript, sound } from './effects.js';
import { strokeChar } from './logic.js';

const LIB = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/hanzi-writer.min.js';

// Bảng viết chữ Hán: xem từng nét rồi tự viết bằng chuột, bút hoặc ngón tay
export default function Writer({ info, onClose }) {
  const dialog = useRef(null);
  const pad = useRef(null);
  const writer = useRef(null);
  const [state, setState] = useState('Đang tải nét chữ…');
  const [mode, setMode] = useState('load'); // load | ready | write | error
  const [size] = useState(() => Math.min(340, innerWidth - 84));
  const char = strokeChar(info.c);

  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    let alive = true;
    const fail = (e) => { if (alive) { setMode('error'); setState(e?.message || 'Không tải được nét chữ này, kiểm tra mạng rồi thử lại.'); } };
    loadScript(LIB).then(() => {
      if (!alive) return;
      const css = getComputedStyle(document.documentElement);
      const v = (n) => css.getPropertyValue(n).trim();
      pad.current.replaceChildren();
      writer.current = window.HanziWriter.create(pad.current, char, {
        width: size, height: size, padding: 16, showCharacter: false, showOutline: true, strokeAnimationSpeed: 1.1, delayBetweenStrokes: 220, drawingWidth: 26,
        strokeColor: v('--ink'), outlineColor: v('--line'), radicalColor: v('--red'), drawingColor: v('--red'), highlightColor: v('--jade'),
        onLoadCharDataSuccess: (d) => { if (!alive) return; setMode('ready'); setState(`${d.strokes.length} nét${d.radStrokes?.length && d.radStrokes.length < d.strokes.length ? ', bộ thủ tô đỏ' : ''}`); writer.current.animateCharacter(); },
        onLoadCharDataError: () => fail(),
      });
    }).catch(fail);
    return () => { alive = false; try { writer.current?.cancelQuiz(); } catch { /* chưa tạo xong */ } };
  }, [char, size]);

  const show = () => { writer.current.cancelQuiz(); setMode('ready'); setState('Xem thứ tự nét'); writer.current.animateCharacter(); };
  const write = () => {
    setMode('write'); setState('Viết nét đầu tiên');
    writer.current.quiz({
      showHintAfterMisses: 2,
      onMistake: () => { sound('bad'); setState('Chưa đúng nét, thử lại'); },
      onCorrectStroke: (d) => { sound('tap'); setState(d.strokesRemaining ? `Đúng, còn ${d.strokesRemaining} nét` : 'Xong'); },
      onComplete: (d) => { celebrate(); setMode('ready'); setState(d.totalMistakes ? `Viết xong, sai ${d.totalMistakes} lần` : 'Viết xong, không sai nét nào'); },
    });
  };
  return (
    <dialog ref={dialog} className="hh-writer" aria-label={`Cách viết chữ ${info.c}`} onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div>
        <header><h2><span lang="ko">{info.c}</span> {info.hv}: {info.g}</h2><button className="hh-btn" onClick={() => dialog.current.close()}>Đóng</button></header>
        <div className="hh-pad" ref={pad} style={{ width: size, height: size }} />
        <p role="status">{state}</p>
        {char !== info.c && <p className="note">Nét mẫu theo dạng <span lang="zh-Hant">{char}</span>, hơi khác dạng Hàn Quốc <span lang="ko">{info.c}</span>.</p>}
        <footer><button className="hh-btn" disabled={mode === 'load' || mode === 'error'} onClick={show}>Xem viết</button><button className="hh-btn main" disabled={mode === 'load' || mode === 'error'} onClick={write}>{mode === 'write' ? 'Viết lại' : 'Tự viết'}</button></footer>
      </div>
    </dialog>
  );
}
