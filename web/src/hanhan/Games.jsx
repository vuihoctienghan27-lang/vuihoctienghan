// Trò chơi trên lớp: cả lớp chơi chung hoặc chia hai đội thay lượt
import { useState } from 'react';
import { speak } from '../shared/speak.js';
import { useKeydown } from '../shared/useKeydown.js';
import { celebrate, sound } from './effects.js';
import { makeBuild, makeMemory, makeQuiz } from './logic.js';

const GAMES = [
  { id: 'quiz', name: 'Đố nhanh', how: 'Chọn nghĩa, chọn từ hoặc chọn đúng chữ Hán trong 4 đáp án.', pic: '❓' },
  { id: 'memory', name: 'Lật thẻ', how: 'Lật hai thẻ để tìm từ và nghĩa của nó. Nhớ vị trí để thắng.', pic: '🎴' },
  { id: 'build', name: 'Ghép chữ', how: 'Nhìn nghĩa và âm Hán Việt, xếp các âm tiết thành từ đúng.', pic: '🧩' },
];
const TEAMS = ['Đội Đỏ', 'Đội Xanh'];
const START = { turn: 0, score: [0, 0], total: 0 };

export default function Games({ roots, ri, onWord }) {
  const [game, setGame] = useState(null);
  const [teams, setTeams] = useState(true);
  const [board, setBoard] = useState(START);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const start = (id) => { setGame(id); setBoard(START); setDone(false); setRound((n) => n + 1); };
  // keepTurn: lật thẻ đúng thì được đi tiếp
  const answer = (ok, keepTurn) => {
    sound(ok ? 'good' : 'bad');
    setBoard((b) => ({ total: b.total + 1, score: b.score.map((s, i) => (ok && i === (teams ? b.turn : 0) ? s + 1 : s)), turn: teams && !keepTurn ? 1 - b.turn : b.turn }));
  };
  const finish = () => { setDone(true); celebrate(); };

  if (!game) {
    return (
      <section className="hh-games">
        <div className="hh-hides" role="group" aria-label="Cách chơi"><button className="hh-chip" aria-pressed={teams} onClick={() => setTeams(true)}>Hai đội</button><button className="hh-chip" aria-pressed={!teams} onClick={() => setTeams(false)}>Cả lớp</button></div>
        <div className="hh-pick">{GAMES.map((g) => <button key={g.id} onClick={() => start(g.id)}><i aria-hidden="true">{g.pic}</i><b>{g.name}</b><span>{g.how}</span></button>)}</div>
      </section>
    );
  }
  const [a, b] = board.score;
  const Play = { quiz: Quiz, memory: Memory, build: Build }[game];
  return (
    <section>
      <div className="hh-board">
        <button className="hh-btn" onClick={() => setGame(null)}>Đổi trò chơi</button>
        {teams ? TEAMS.map((t, i) => <div key={t} className="hh-team" data-team={i} data-turn={(!done && board.turn === i) || undefined}><span>{t}</span><b key={board.score[i]}>{board.score[i]}</b></div>)
          : <div className="hh-team" data-team="1"><span>Đúng</span><b key={a}>{a}</b></div>}
      </div>
      {done ? (
        <div className="hh-quiz"><p className="show">{!teams ? `${a}/${board.total} lần đúng` : a === b ? 'Hai đội hòa' : `${TEAMS[a > b ? 0 : 1]} thắng`}</p>{teams && <p className="sub">{a} : {b}</p>}<button className="hh-btn main" onClick={() => start(game)}>Chơi lại</button></div>
      ) : <Play key={round} {...{ roots, ri, answer, finish, onWord }} />}
    </section>
  );
}

function Quiz({ roots, ri, answer, finish, onWord }) {
  const [list] = useState(() => makeQuiz(roots, ri));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState(null);
  const root = roots[ri];
  const q = list[at];
  const pick = (o) => { if (picked !== null) return; setPicked(o); answer(o === q.answer); speak(root.words[q.wi].w); };
  const next = () => { if (at + 1 === list.length) finish(); else { setAt(at + 1); setPicked(null); } };
  useKeydown((e) => {
    if (window.LessonAnnotate?.isOpen() || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (/^[1-4]$/.test(e.key) && q.options[e.key - 1]) pick(q.options[e.key - 1]);
    else if (picked !== null && (e.key === 'Enter' || e.key === 'ArrowRight')) { e.preventDefault(); next(); }
  });
  return (
    <div className="hh-quiz" key={at}>
      <h2>Câu {at + 1}/{list.length}. {q.ask}</h2>
      <p className="show" lang={q.kind === 'word' ? 'vi' : 'ko'}>{q.show}</p>
      <p className="sub">{q.sub}</p>
      <div className="hh-options">
        {q.options.map((o, i) => <button key={o} lang="ko" disabled={picked !== null} data-state={picked === null ? undefined : o === q.answer ? 'right' : o === picked ? 'wrong' : 'rest'} onClick={() => pick(o)}><small>{i + 1}</small>{o}</button>)}
      </div>
      <div className="hh-result" role="status">
        {picked !== null && <><b data-ok={picked === q.answer}>{picked === q.answer ? 'Đúng rồi' : `Đáp án: ${q.answer}`}</b><button className="hh-btn" onClick={() => onWord(q.wi)}>Xem từ này</button><button className="hh-btn main" autoFocus onClick={next}>{at + 1 < list.length ? 'Câu sau' : 'Xem kết quả'}</button></>}
      </div>
    </div>
  );
}

function Memory({ roots, ri, answer, finish }) {
  const [cards] = useState(() => makeMemory(roots[ri]));
  const [up, setUp] = useState([]); // hai thẻ đang lật
  const [found, setFound] = useState(() => new Set());
  const [miss, setMiss] = useState(false);
  const flip = (i) => {
    if (miss || up.includes(i) || found.has(cards[i].id)) return;
    sound('tap');
    if (cards[i].side === 'ko') speak(cards[i].text);
    if (!up.length) { setUp([i]); return; }
    const ok = cards[up[0]].id === cards[i].id;
    setUp([up[0], i]);
    if (ok) {
      const next = new Set(found).add(cards[i].id);
      answer(true, true); setFound(next); setUp([]);
      if (next.size * 2 === cards.length) setTimeout(finish, 900);
    } else setMiss(true); // chờ giáo viên bấm úp lại: cả lớp kịp đọc
  };
  const back = () => { setUp([]); setMiss(false); answer(false); };
  return (
    <div className="hh-quiz">
      <div className="hh-cards">
        {cards.map((c, i) => {
          const face = up.includes(i) || found.has(c.id);
          return (
            <button key={i} data-up={face || undefined} data-found={found.has(c.id) || undefined} aria-label={face ? c.text : `Thẻ ${i + 1}`} onClick={() => (miss ? back() : flip(i))}>
              <span className="in"><span className="back" lang="ko">{roots[ri].root}</span><span className="front" data-side={c.side} lang={c.side}>{face || miss ? c.text : ''}</span></span>
            </button>
          );
        })}
      </div>
      <div className="hh-result" role="status">{miss ? <><b>Chưa phải một cặp</b><button className="hh-btn main" onClick={back}>Úp lại</button></> : `Đã tìm được ${found.size}/${cards.length / 2} cặp`}</div>
    </div>
  );
}

function Build({ roots, ri, answer, finish, onWord }) {
  const [list] = useState(() => makeBuild(roots, ri));
  const [at, setAt] = useState(0);
  const [put, setPut] = useState([]); // id các mảnh đã xếp
  const [state, setState] = useState(null); // null | right | wrong
  const q = list[at];
  const tile = (id) => q.tiles.find((t) => t.id === id);
  const add = (id) => {
    if (state || put.includes(id)) return;
    const next = [...put, id];
    setPut(next); sound('tap');
    if (next.length < q.parts.length) return;
    const ok = next.map((x) => tile(x).ko).join('') === q.word;
    setState(ok ? 'right' : 'wrong'); answer(ok); speak(q.word);
  };
  const next = () => { if (at + 1 === list.length) finish(); else { setAt(at + 1); setPut([]); setState(null); } };
  return (
    <div className="hh-quiz" key={at}>
      <h2>Câu {at + 1}/{list.length}. Ghép thành từ có nghĩa này</h2>
      <p className="show" lang="vi">{q.vi}</p>
      <p className="sub">{q.hv}</p>
      <div className="hh-slots" data-state={state}>
        {q.parts.map((p, i) => { const t = tile(put[i]); return <button key={i} lang="ko" disabled={!t || !!state} aria-label={t ? `Bỏ ${t.ko}` : `Ô ${i + 1}`} onClick={() => setPut(put.filter((_, k) => k !== i))}>{t?.ko}</button>; })}
      </div>
      <div className="hh-tiles">{q.tiles.map((t) => <button key={t.id} disabled={put.includes(t.id) || !!state} onClick={() => add(t.id)}><b lang="ko">{t.ko}</b><span lang="ko">{t.han || '·'}</span></button>)}</div>
      <div className="hh-result" role="status">{state && <><b data-ok={state === 'right'}>{state === 'right' ? 'Đúng rồi' : `Đáp án: ${q.word}`}</b><button className="hh-btn" onClick={() => onWord(roots[ri].words.findIndex((w) => w.w === q.word))}>Xem từ này</button><button className="hh-btn main" autoFocus onClick={next}>{at + 1 < list.length ? 'Câu sau' : 'Xem kết quả'}</button></>}</div>
    </div>
  );
}
