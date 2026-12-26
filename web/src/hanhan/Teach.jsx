// Màn hình giảng dạy: danh sách gốc, bài giảng từng gốc, xem lớn một từ, đố cả lớp
import { useEffect, useMemo, useRef, useState } from 'react';
import { speak } from '../shared/speak.js';
import { useKeydown } from '../shared/useKeydown.js';
import { buildIndex, buildLookup, hanjaOf, strokeChar, syllables } from './logic.js';
import { transition } from './effects.js';
import Games from './Games.jsx';
import MindMap from './MindMap.jsx';
import SearchBox from './SearchBox.jsx';
import Writer from './Writer.jsx';

const HIDES = [['vi', 'Nghĩa'], ['hv', 'Hán Việt'], ['ex', 'Ví dụ']];
const VIEWS = [['lesson', 'Bài giảng'], ['map', 'Sơ đồ'], ['game', 'Trò chơi']];
const ZOOMS = [0.85, 1, 1.15, 1.3, 1.5];
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const keep = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* trình duyệt chặn lưu: bỏ qua */ } };

function startPlace(roots, look) {
  const p = new URLSearchParams(location.search);
  const ri = look.byRoot.get(p.get('goc')) ?? 0;
  const wi = roots[ri].words.findIndex((w) => w.w === p.get('tu'));
  return { ri, wi: wi < 0 ? null : wi, han: null, view: VIEWS.some(([v]) => v === p.get('xem')) ? p.get('xem') : 'lesson' };
}

export default function Teach({ roots, note, closeNote, importButton }) {
  const index = useMemo(() => buildIndex(roots), [roots]);
  const look = useMemo(() => buildLookup(roots), [roots]);
  const [place, setPlace] = useState(() => startPlace(roots, look)); // wi: từ đang xem lớn, han: chữ Hán đang lọc
  const [hide, setHide] = useState({ vi: false, hv: false, ex: false });
  const [zoom, setZoom] = useState(() => read('hhTeachZoom', 1));
  const [side, setSide] = useState(() => window.innerWidth > 900);
  const [dark, setDark] = useState(() => read('hhTeachDark', false));
  const [writing, setWriting] = useState(null); // chữ Hán đang mở bảng viết
  const [full, setFull] = useState(false);
  const input = useRef(null);
  const { ri, wi, han, view } = place;
  const root = roots[ri];
  const word = wi === null ? null : root.words[wi];

  // Đổi gốc bằng mũi tên thì giữ nguyên kiểu xem; mở từ rồi quay lại cũng về đúng kiểu xem trước đó
  const go = (next, dir) => transition(() => setPlace((p) => ({ ri: p.ri, wi: null, han: null, view: next.ri === undefined || next.ri === p.ri ? p.view : 'lesson', ...next })), dir);
  const goRoot = (d) => go({ ri: (ri + d + roots.length) % roots.length, view }, d > 0 ? 'next' : 'prev');
  const goWord = (d) => go({ wi: (wi + d + root.words.length) % root.words.length, han }, d > 0 ? 'next' : 'prev');
  const openWord = (w) => { const at = look.byWord.get(w); if (at) go(at); };

  useEffect(() => { // link mở lại đúng chỗ đang dạy, gửi được cho giáo viên khác
    const p = new URLSearchParams({ goc: root.root, ...(word && { tu: word.w }), ...(view !== 'lesson' && { xem: view }) });
    history.replaceState(null, '', `?${p}`);
    document.title = `${word ? word.w : root.root} | Dạy Hán Hàn`;
    window.scrollTo(0, 0);
    window.LessonAnnotate?.setPage(`hanhan:${root.root}:${word?.w || view}`); // mỗi màn một lớp nét vẽ
  }, [root, word, view]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; keep('hhTeachDark', dark); }, [dark]);
  useEffect(() => {
    window.LessonAnnotate?.mount({ fab: false }); // đã có nút "Vẽ" ở thanh trên
    const onFull = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFull);
    return () => document.removeEventListener('fullscreenchange', onFull);
  }, []);

  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  const changeZoom = (d) => { const next = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + d))]; setZoom(next); keep('hhTeachZoom', next); };

  useKeydown((e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.key === '/') { e.preventDefault(); input.current.focus(); return; }
    if (writing || window.LessonAnnotate?.isOpen()) return; // đang vẽ: nhường phím tắt cho thanh vẽ
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (view === 'game' && !word) return; e.preventDefault(); (word ? goWord : goRoot)(e.key === 'ArrowRight' ? 1 : -1); }
    else if (e.key === 'Escape' && (word || han)) go({});
    else if (e.key === 'Escape' && view !== 'lesson') go({ view: 'lesson' });
    else if (e.key === 'f' || e.key === 'F') toggleFull();
  });

  return (
    <div className="hh-app" data-side={side}>
      <header className="hh-top">
        <button className="hh-btn" aria-expanded={side} onClick={() => setSide(!side)}>Danh sách</button>
        <SearchBox index={index} inputRef={input} onPick={(it) => go({ ri: it.ri, wi: it.wi ?? null, han: it.c ?? null })} />
        <div className="hh-tools">
          <span className="hh-zoom"><button className="hh-btn" aria-label="Thu nhỏ chữ" disabled={zoom === ZOOMS[0]} onClick={() => changeZoom(-1)}>A−</button><button className="hh-btn" aria-label="Phóng to chữ" disabled={zoom === ZOOMS.at(-1)} onClick={() => changeZoom(1)}>A+</button></span>
          {window.LessonAnnotate && <button className="hh-btn" onClick={() => window.LessonAnnotate.toggle()}>Vẽ</button>}
          <button className="hh-btn" aria-pressed={dark} onClick={() => transition(() => setDark(!dark))}>{dark ? 'Nền sáng' : 'Nền tối'}</button>
          <button className="hh-btn" onClick={toggleFull} title="Phím F">{full ? 'Thu lại' : 'Toàn màn hình'}</button>
        </div>
      </header>
      {side && <Side roots={roots} ri={ri} onPick={(i) => { go({ ri: i }); if (window.innerWidth <= 900) setSide(false); }} importButton={importButton} />}
      <main className="hh-main">
        {note && <p className="hh-note" role="status">{note}<button className="hh-link" onClick={closeNote}>Đóng</button></p>}
        <div style={{ zoom }}>
          {word ? <Word key={word.w} {...{ root, roots, word, look, openWord, goWord, hide, setHide, go }} onWrite={setWriting} n={`${wi + 1}/${root.words.length}`} /> : (
            <>
              <div className="hh-bar hh-nav">
                <div className="hh-tabs" role="group" aria-label="Kiểu xem">{VIEWS.map(([v, label]) => <button key={v} aria-pressed={view === v} onClick={() => view !== v && go({ view: v })}>{label}</button>)}</div>
                {view !== 'lesson' && <h1><span lang="ko">{root.root}</span>: {root.hanja.map((h) => h.hv).filter((x, i, l) => l.indexOf(x) === i).join(', ')}</h1>}
                <Pager label={`${ri + 1}/${roots.length}`} what="gốc" go={goRoot} />
              </div>
              {view === 'map' ? <MindMap key={root.root} root={root} onWord={(i) => go({ wi: i })} onWrite={(c) => setWriting(root.hanja.find((h) => h.c === c))} />
                : view === 'game' ? <Games key={root.root} roots={roots} ri={ri} onWord={(i) => go({ wi: i })} />
                  : <Root key={root.root} {...{ root, look, openWord, hide, setHide, han, go }} onWrite={setWriting} />}
            </>
          )}
        </div>
      </main>
      {writing && <Writer info={writing} onClose={() => setWriting(null)} />}
    </div>
  );
}

function Side({ roots, ri, onPick, importButton }) {
  const box = useRef(null);
  useEffect(() => { box.current.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [ri]);
  return (
    <nav className="hh-side" aria-label="200 gốc Hán Hàn" ref={box}>
      <div className="hh-roots">
        {roots.map((r, i) => <button key={r.root} lang="ko" aria-current={i === ri ? 'true' : undefined} title={r.hanja.map((h) => h.hv).join(', ')} onClick={() => onPick(i)}>{r.root}</button>)}
      </div>
      <div className="hh-side-foot">{importButton}<a className="hh-btn" href="classes.html">Về lớp học</a></div>
    </nav>
  );
}

// Nội dung đang che: bấm vào để mở riêng chỗ đó (hỏi học viên trước rồi mới mở)
function Cover({ on, label, children }) {
  const [shown, setShown] = useState(false);
  const [was, setWas] = useState(on);
  if (was !== on) { setWas(on); setShown(false); }
  return on && !shown ? <button className="hh-cover" onClick={(e) => { e.stopPropagation(); setShown(true); }}>Mở {label}</button> : children;
}

const Hides = ({ hide, setHide }) => (
  <div className="hh-hides" role="group" aria-label="Che nội dung">
    <span>Che:</span>
    {HIDES.map(([k, label]) => <button key={k} className="hh-chip" aria-pressed={hide[k]} onClick={() => setHide((h) => ({ ...h, [k]: !h[k] }))}>{label}</button>)}
  </div>
);

const Say = ({ text, big }) => <button className={`hh-say${big ? ' big' : ''}`} aria-label={`Nghe ${text}`} onClick={(e) => { e.stopPropagation(); speak(text); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>;

const Mark = ({ word }) => [...word.w].map((c, i) => (i === word.i ? <mark key={i}>{c}</mark> : c));

// Từ tiếng Hàn trong lời giải thích bấm được nếu có trong bài
const Rich = ({ text, look, openWord }) => text.split(/([가-힣]+)/).map((part, i) => (
  i % 2 && look.byWord.has(part) ? <button key={i} className="hh-link" lang="ko" onClick={() => openWord(part)}>{part}</button> : part
));

// Từ vừa bấm bay vào giữa màn hình (view transition ghép hai phần tử cùng tên)
const lift = (e) => { e.currentTarget.style.viewTransitionName = 'hh-word'; };

function Root({ root, look, openWord, hide, setHide, han, go, onWrite }) {
  const words = root.words.map((w, i) => ({ w, i })).filter(({ w }) => !han || hanjaOf(w) === han);
  return (
    <>
      <section className="hh-head">
        <span className="hh-seal big" lang="ko">{root.root}</span>
        <div>
          <h1><span lang="ko">{root.root}</span>: {[...new Set(root.hanja.map((h) => h.hv))].join(', ')} <Say text={root.root} /></h1>
          <p><Rich text={root.tip} look={look} openWord={openWord} /></p>
        </div>
      </section>
      <section className="hh-hanja" data-n={Math.min(root.hanja.length, 4)} aria-label="Chữ Hán của gốc này">
        {root.hanja.map((h) => {
          const n = root.words.filter((w) => hanjaOf(w) === h.c).length;
          return (
            <article key={h.c} data-on={han === h.c || undefined} data-off={(han && han !== h.c) || undefined}>
              {strokeChar(h.c) ? <button className="hh-han" lang="ko" aria-label={`Xem cách viết ${h.c}`} onClick={() => onWrite(h)}>{h.c}<small lang="vi">Viết</small></button> : <span className="hh-han" lang="ko">{h.c}</span>}
              <div>
                <h2>{h.hv} <small>{h.g}</small></h2>
                <p><Rich text={h.n} look={look} openWord={openWord} /></p>
                {root.hanja.length > 1 && <button className="hh-chip" aria-pressed={han === h.c} onClick={() => go({ han: han === h.c ? null : h.c })}>{han === h.c ? 'Hiện tất cả từ' : `Chỉ xem ${n} từ này`}</button>}
              </div>
              <span className="hh-pic" aria-hidden="true">{h.e}</span>
            </article>
          );
        })}
      </section>
      <div className="hh-bar">
        <h2>{words.length} từ {han && <>dùng chữ <span lang="ko">{han}</span></>}</h2>
        <Hides hide={hide} setHide={setHide} />
      </div>
      <ul className="hh-words">
        {words.map(({ w, i }) => (
          <li key={w.w}>
            <div className="hh-w1"><button className="hh-open" lang="ko" title="Xem lớn từ này" onClick={(e) => { lift(e); go({ wi: i, han }); }}><Mark word={w} /></button><Say text={w.w} /></div>
            <Cover on={hide.vi} label="nghĩa"><p className="vi">{w.vi}</p></Cover>
            <Cover on={hide.hv} label="Hán Việt"><p className="hv"><span lang="ko">{w.h}</span> {w.hv}</p></Cover>
            <Cover on={hide.ex} label="ví dụ"><div className="ex"><p><span lang="ko">{w.ex}</span><br />{w.t}</p><Say text={w.ex} /></div></Cover>
          </li>
        ))}
      </ul>
    </>
  );
}

const Pager = ({ label, what, go }) => (
  <div className="hh-pager">
    <button className="hh-btn" aria-label={`${what} trước`} onClick={() => go(-1)}>←</button><span>{label}</span><button className="hh-btn" aria-label={`${what} sau`} onClick={() => go(1)}>→</button>
  </div>
);

function Word({ roots, root, word, look, openWord, goWord, hide, setHide, go, onWrite, n }) {
  const parts = syllables(word);
  const [at, setAt] = useState(word.i); // âm tiết đang chọn để xem các từ cùng chữ Hán
  const part = parts[at];
  const kin = part.han ? [...(look.byHanja.get(part.han)?.values() || [])].filter((x) => x.w !== word.w) : [];
  const jump = part.ko !== root.root ? look.byRoot.get(part.ko) : undefined;
  return (
    <>
      <div className="hh-bar">
        <button className="hh-btn" onClick={() => go({})}>← Gốc <span lang="ko">{root.root}</span></button>
        <Hides hide={hide} setHide={setHide} />
        <Pager label={n} what="từ" go={goWord} />
      </div>
      <section className="hh-focus">
        <div className="hh-parts" style={{ viewTransitionName: 'hh-word' }}>
          {parts.map((p, i) => (
            <button key={i} aria-pressed={i === at} data-root={i === word.i || undefined} onClick={() => setAt(i)}>
              <span className="ko" lang="ko">{p.ko}</span>
              {hide.hv ? <span className="han">?</span> : <><span className="han" lang="ko">{p.han || '·'}</span><span className="hv">{p.hv || (p.han ? root.hanja.find((h) => h.c === p.han)?.hv : 'thuần Hàn')}</span></>}
            </button>
          ))}
          <Say text={word.w} big />
        </div>
        <Cover on={hide.vi} label="nghĩa"><p className="hh-mean">{word.vi}</p></Cover>
        <Cover on={hide.ex} label="ví dụ"><div className="hh-ex"><p lang="ko">{word.ex} <Say text={word.ex} /></p><p>{word.t}</p></div></Cover>
      </section>
      {part.han && (
        <section className="hh-kin">
          <h2>{kin.length ? <>{kin.length} từ khác cũng có chữ <span lang="ko">{part.han}</span></> : <>Chưa có từ nào khác dùng chữ <span lang="ko">{part.han}</span> trong bài</>}</h2>
          <div>{kin.map((k) => <button key={k.w} onClick={() => openWord(k.w)}><b lang="ko">{k.w}</b>{!hide.vi && <span>{k.vi}</span>}</button>)}</div>
          {strokeChar(part.han) && <button className="hh-btn" onClick={() => onWrite(roots[look.byRoot.get(part.ko)]?.hanja.find((h) => h.c === part.han) || { c: part.han, hv: part.hv, g: `trong ${word.w}` })}>Cách viết <span lang="ko">{part.han}</span></button>}{' '}
          {jump !== undefined && <button className="hh-btn" onClick={() => go({ ri: jump, han: roots[jump].hanja.some((h) => h.c === part.han) ? part.han : null })}>Mở bài gốc <span lang="ko">{part.ko}</span></button>}
        </section>
      )}
    </>
  );
}
