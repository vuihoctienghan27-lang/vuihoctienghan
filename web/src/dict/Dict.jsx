import { useEffect, useState } from 'react';
import { useUid } from '../shared/firebase.js';
import { plain } from '../shared/text.js';
import DailyCards from './DailyCards.jsx';
import SearchBox from './SearchBox.jsx';
import WordCard from './WordCard.jsx';
import { brief, buildIndex, findKorean, findVietnamese, hasHangul, levelName, nearby, posName, remember, toView } from './logic.js';
import { translate } from './translate.js';
import { useVocabulary } from './vocabulary.js';

// Từ điển đầy đủ (~27 MB) nạp ngầm, xong (hoặc lỗi) thì phát sự kiện fulldictready
function useIndex() {
  const [index, setIndex] = useState(null);
  useEffect(() => {
    const build = () => setIndex(buildIndex(window.AutoVocabDict, window.AutoVocabDictFull));
    if (window.AutoVocabDictFull) build();
    window.addEventListener('fulldictready', build);
    return () => window.removeEventListener('fulldictready', build);
  }, []);
  return index;
}

// Từ đang tra nằm trên địa chỉ (?q=배): gửi link được, bấm Back về từ trước
const queryInUrl = () => (new URLSearchParams(window.location.search).get('q') || '').trim();
function useQuery() {
  const [query, setQuery] = useState(() => ({ q: queryInUrl() })); // object mới mỗi lần để tra lại được cùng một từ
  useEffect(() => {
    const onPop = () => setQuery({ q: queryInUrl() });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const go = (value) => {
    const q = value.trim();
    if (q !== queryInUrl()) window.history.pushState(null, '', q ? `?q=${encodeURIComponent(q)}` : window.location.pathname);
    setQuery({ q });
    window.scrollTo(0, 0);
  };
  return [query, go];
}

const RECENT = 'dictRecent';
function useRecent() {
  const [recent, setRecent] = useState(() => {
    try { const list = JSON.parse(localStorage.getItem(RECENT)); return Array.isArray(list) ? list.filter((w) => typeof w === 'string') : []; } catch { return []; }
  });
  const update = (change) => setRecent((old) => {
    const list = change(old);
    try { localStorage.setItem(RECENT, JSON.stringify(list)); } catch { /* chế độ riêng tư: chỉ nhớ trong trang */ }
    return list;
  });
  return [recent, (word) => update((old) => remember(old, word)), () => update(() => [])];
}

// Từ không có trong từ điển → nhờ Naver / KRDict trực tuyến
async function searchOnline(word) {
  const res = await window.VocabExternal.fetchExamples(word, word);
  if (res?.status !== 'ok' || !res.examples.length) return null;
  const examples = res.examples.slice(0, 3).map((x) => ({ ko: plain(x.ko).trim(), vi: plain(x.vi).trim() })).filter((x) => x.ko);
  const meaning = await translate(word);
  if (!meaning) return null;
  const senses = [{ meaning, definition: '', examples }];
  return { word, source: 'Tra trực tuyến (dịch máy)', groups: [{ pos: '', level: 0, definition: '', senses }], senses };
}

export default function Dict() {
  const uid = useUid();
  const vocabulary = useVocabulary(uid);
  const index = useIndex();
  const [query, go] = useQuery();
  const [text, setText] = useState(query.q);
  const [result, setResult] = useState(null);
  const [recent, addRecent, clearRecent] = useRecent();
  const { q } = query;

  useEffect(() => {
    setText(q);
    document.title = `${q ? `${q} - ` : ''}Từ Điển TOPIK - Vui Học Tiếng Hàn`;
    if (!q || !index) { setResult(null); return undefined; }
    if (!hasHangul(q)) {
      const entries = findVietnamese(index, q, 20);
      if (entries.length) { setResult({ kind: 'list', q, entries }); addRecent(q); } else setResult({ kind: 'none', q, near: nearby(index, q) });
      return undefined;
    }
    const show = (view) => { setResult({ kind: 'word', view }); addRecent(view.word); };
    const entry = findKorean(index, q);
    if (entry) { show(toView(entry, plain)); return undefined; }

    let stale = false;
    setResult({ kind: 'online' });
    searchOnline(q).then(
      (view) => { if (stale) return; if (view) show(view); else setResult({ kind: 'none', q, near: nearby(index, q) }); },
      () => { if (!stale) setResult({ kind: 'failed', q, near: nearby(index, q) }); },
    );
    return () => { stale = true; };
  }, [query, index]);

  return (
    <main className="wrapper">
      <h1 className="d-title">Từ điển Hàn - Việt</h1>
      <SearchBox index={index} text={text} setText={setText} onSearch={go} />
      {index && !index.vi.length && <p className="d-note" role="alert">Chưa tải được từ điển đầy đủ. Hãy kiểm tra mạng rồi tải lại trang.</p>}
      {!index && !q && <p className="d-note">Đang tải từ điển…</p>}

      <div aria-live="polite">
        {q && !index && <Notice title="Đang tải từ điển…" text="Kết quả sẽ hiện ngay khi tải xong." />}
        {result?.kind === 'word' && <WordCard key={result.view.word} view={result.view} uid={uid} vocabulary={vocabulary} />}
        {result?.kind === 'list' && <MatchList {...result} onPick={go} />}
        {result?.kind === 'online' && <Notice title="Đang tra trực tuyến…" text="Từ này chưa có trong từ điển của trang." />}
        {result?.kind === 'none' && <Notice title={<>Không tìm thấy "{result.q}"</>} text="Hãy kiểm tra lại chính tả hoặc thử một từ ngắn hơn." near={result.near} onPick={go} />}
        {result?.kind === 'failed' && <Notice title="Không tra được lúc này" text="Hãy kiểm tra mạng rồi thử lại." near={result.near} onPick={go} onRetry={() => go(result.q)} />}
      </div>

      {!q && recent.length > 0 && (
        <div className="d-chips">
          <span className="d-chips-label">Vừa tra</span>
          {recent.map((w) => <button key={w} className="d-chip" onClick={() => go(w)}>{w}</button>)}
          <button className="d-link" onClick={clearRecent}>Xoá lịch sử</button>
        </div>
      )}
      <DailyCards compact={!!q} />
    </main>
  );
}

const wordOf = (entry) => entry.base || entry.w;

function MatchList({ q, entries, onPick }) {
  return (
    <div className="d-card d-list">
      <p>Từ tiếng Hàn cho "<b>{q}</b>"</p>
      {entries.map((e) => (
        <button key={e.w} className="d-match" onClick={() => onPick(e.w)}>
          <span className="d-match-top"><b lang="ko">{plain(e.w)}</b>{posName(e.t) && <span>{posName(e.t)}</span>}{levelName(e.l) && <span>{levelName(e.l)}</span>}</span>
          <span className="d-match-mean">{plain(brief(e, 4, q))}</span>
        </button>
      ))}
    </div>
  );
}

function Notice({ title, text, near = [], onPick, onRetry }) {
  return (
    <div className="d-card d-empty">
      <h2>{title}</h2>
      <p>{text}</p>
      {onRetry && <button className="d-link" onClick={onRetry}>Thử lại</button>}
      {near.length > 0 && (
        <div className="d-chips">
          <span className="d-chips-label">Có phải bạn tìm</span>
          {near.map((e) => <button key={wordOf(e)} className="d-chip" onClick={() => onPick(wordOf(e))}><span lang="ko">{plain(wordOf(e))}</span><small>{plain(brief(e, 1))}</small></button>)}
        </div>
      )}
    </div>
  );
}
