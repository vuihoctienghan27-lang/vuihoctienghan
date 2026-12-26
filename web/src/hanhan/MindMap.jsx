import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { speak } from '../shared/speak.js';
import { sound } from './effects.js';
import { layoutMap } from './logic.js';

const LINES = ['var(--red)', 'var(--jade)', 'var(--gold)', 'var(--sky)'];

// Đường nối hơi cong, lệch sang một bên 10% chiều dài
const curve = (a, b) => `M${a.x} ${a.y}Q${(a.x + b.x) / 2 - (b.y - a.y) * 0.1} ${(a.y + b.y) / 2 + (b.x - a.x) * 0.1} ${b.x} ${b.y}`;

// Sơ đồ sống: bấm từ để nghe và mở nghĩa, bấm lần nữa để xem lớn; kéo để sắp xếp lại
export default function MindMap({ root, onWord, onWrite }) {
  const map = useMemo(() => layoutMap(root), [root]);
  const [moved, setMoved] = useState({});
  const [open, setOpen] = useState(() => new Set());
  const [focus, setFocus] = useState(null); // chữ Hán đang được rọi sáng
  const box = useRef(null);
  const drag = useRef(null);
  // Màn hình hẹp phải cuộn ngang: mở ra là thấy gốc ở giữa
  useLayoutEffect(() => { const s = box.current.parentElement; s.scrollLeft = (s.scrollWidth - s.clientWidth) / 2; }, []);
  const pos = (key, p) => moved[key] || p;
  const color = (c) => LINES[Math.max(0, root.hanja.findIndex((h) => h.c === c)) % LINES.length];
  const center = pos('root', { x: 50, y: 50 });
  const hub = (c) => { const h = map.hanja.find((x) => x.c === c); return h ? pos(`h${c}`, h) : center; };

  const grab = (key, p, tap) => ({
    style: { left: `${p.x}%`, top: `${p.y}%` },
    onPointerDown: (e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { key, x: e.clientX, y: e.clientY, p, live: false }; },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d || d.key !== key || (!d.live && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6)) return;
      d.live = true;
      const r = box.current.getBoundingClientRect();
      const keep = (n) => Math.max(5, Math.min(95, n));
      setMoved((m) => ({ ...m, [key]: { x: keep(d.p.x + ((e.clientX - d.x) / r.width) * 100), y: keep(d.p.y + ((e.clientY - d.y) / r.height) * 100) } }));
    },
    onPointerCancel: () => { drag.current = null; },
    onClick: () => { const d = drag.current; drag.current = null; if (!d?.live) tap(); },
  });

  const tapWord = (wi) => {
    if (open.has(wi)) { onWord(wi); return; }
    sound('tap'); speak(root.words[wi].w);
    setOpen(new Set(open).add(wi));
  };
  const all = open.size === root.words.length;
  const dim = (c) => (focus && focus !== c) || undefined;
  return (
    <section className="hh-map">
      <div className="hh-bar">
        <p>Bấm vào từ để nghe và mở nghĩa, bấm lần nữa để xem lớn. Kéo để sắp xếp lại.</p>
        <button className="hh-btn" onClick={() => setOpen(all ? new Set() : new Set(root.words.keys()))}>{all ? 'Che hết' : 'Mở hết'}</button>
        {Object.keys(moved).length > 0 && <button className="hh-btn" onClick={() => setMoved({})}>Xếp lại</button>}
      </div>
      <div className="hh-map-scroll">
        <div className="hh-map-box" ref={box}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {map.hanja.map((h, i) => { const p = pos(`h${h.c}`, h); return <path key={h.c} d={curve(center, p)} stroke={color(h.c)} strokeWidth="5" data-dim={dim(h.c)} style={{ '--i': i }} />; })}
            {map.words.map((w, i) => { const p = pos(`w${w.wi}`, w); const a = hub(w.c); return <path key={w.wi} d={curve(a, p)} stroke={color(w.c)} strokeWidth="2.5" data-dim={dim(w.c)} style={{ '--i': i + 3 }} />; })}
          </svg>
          <button className="hh-node root" lang="ko" {...grab('root', center, () => { setFocus(null); speak(root.root); })}><span className="hh-seal big">{root.root}</span></button>
          {map.hanja.map((h, i) => {
            const info = root.hanja.find((x) => x.c === h.c);
            const g = grab(`h${h.c}`, pos(`h${h.c}`, h), () => { sound('tap'); setFocus(focus === h.c ? null : h.c); });
            return <button key={h.c} className="hh-node han" data-dim={dim(h.c)} aria-pressed={focus === h.c} {...g} style={{ ...g.style, '--i': i, '--c': color(h.c) }}><b lang="ko">{h.c}</b><span>{info.hv}</span></button>;
          })}
          {map.words.map((w, i) => {
            const word = root.words[w.wi]; const shown = open.has(w.wi);
            const g = grab(`w${w.wi}`, pos(`w${w.wi}`, w), () => tapWord(w.wi));
            return <button key={w.wi} className="hh-node word" data-open={shown || undefined} data-dim={dim(w.c)} {...g} style={{ ...g.style, '--i': i + 3, '--c': color(w.c) }}><b lang="ko">{word.w}</b>{shown && <span>{word.vi}</span>}</button>;
          })}
        </div>
      </div>
      {focus && (() => { const h = root.hanja.find((x) => x.c === focus); return <p className="hh-map-tip" role="status"><b lang="ko">{h.c}</b> {h.hv}: {h.g} <button className="hh-link" onClick={() => onWrite(h.c)}>Xem cách viết</button></p>; })()}
    </section>
  );
}
