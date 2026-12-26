import { useEffect, useRef, useState } from 'react';
import { useUid } from '../shared/firebase.js';
import { speak } from '../shared/speak.js';
import { plain } from '../shared/text.js';
import DailyCards from './DailyCards.jsx';
import SaveDialog from './SaveDialog.jsx';
import { buildIndex, findKorean, findVietnamese, hasHangul, toView, vocabKey } from './logic.js';
import { translate, useTranslations } from './translate.js';
import { addList, removeWord, saveWord, useVocabulary } from './vocabulary.js';

const notify = (icon, title, text) => window.Swal.fire({ icon, title, text, confirmButtonText: 'OK' });

// Từ điển đầy đủ (~24 MB) nạp ngầm, xong thì phát sự kiện fulldictready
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

// Từ không có trong từ điển → nhờ Naver / KRDict trực tuyến
async function searchOnline(word) {
  const res = await window.VocabExternal.fetchExamples(word, word);
  if (res?.status !== 'ok' || !res.examples.length) return null;
  const examples = res.examples.slice(0, 3).map((x) => ({ ko: plain(x.ko).trim(), vi: plain(x.vi).trim() })).filter((x) => x.ko);
  const meaning = await translate(word);
  if (!meaning) return null;
  return { word, pos: '', definition: '', source: 'Tra trực tuyến (dịch máy)', senses: [{ meaning, definition: '', examples }] };
}

export default function Dict() {
  const uid = useUid();
  const vocabulary = useVocabulary(uid);
  const index = useIndex();
  const [text, setText] = useState('');
  const [query, setQuery] = useState(null); // { q } — object mới mỗi lần bấm Tra để tra lại được cùng một từ
  const [result, setResult] = useState(null);
  const waiting = query && !index;

  const search = (value) => {
    const q = value.trim();
    if (q) setQuery({ q });
  };

  useEffect(() => {
    if (!query || !index) return undefined;
    const { q } = query;
    if (!hasHangul(q)) {
      const entries = findVietnamese(index, q);
      if (entries.length) setResult({ kind: 'list', query: q, entries });
      else notify('info', 'Không tìm thấy', `Không tìm thấy từ Việt "${q}"`);
      return undefined;
    }
    const entry = findKorean(index, q);
    if (entry) { setResult({ kind: 'word', view: toView(entry, plain) }); return undefined; }

    let stale = false;
    window.Swal.fire({ title: 'Đang tra...', text: `Tìm "${q}" qua API...`, didOpen: () => window.Swal.showLoading() });
    searchOnline(q).then((view) => {
      if (stale) return;
      window.Swal.close();
      if (view) setResult({ kind: 'word', view });
      else notify('info', 'Không tìm thấy', q);
    }, () => { if (!stale) notify('error', 'Lỗi', 'Không thể tra từ'); });
    return () => { stale = true; };
  }, [query, index]);

  return (
    <div className="wrapper">
      <Hero />
      <form className="dict-search-wrap" onSubmit={(e) => { e.preventDefault(); search(text); }}>
        <div className="dict-search-row">
          <input
            type="text" className="dict-search-input" placeholder="Nhập từ Hàn hoặc Việt để tra..." autoComplete="off"
            value={text} onChange={(e) => setText(e.target.value)}
          />
          <button className="dict-search-btn"><SearchIcon strokeWidth="2.5" /> Tra</button>
        </div>
      </form>

      {waiting ? <div className="result-card">Đang tải từ điển, kết quả sẽ hiện ngay khi xong…</div>
        : result?.kind === 'word' ? <WordCard key={result.view.word} view={result.view} uid={uid} vocabulary={vocabulary} />
          : result?.kind === 'list' ? <MatchList {...result} onPick={(w) => { setText(w); search(w); }} />
            : null}

      <DailyCards />
    </div>
  );
}

const SearchIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
);

function Hero() {
  return (
    <div className="hero-section">
      <div className="hero-bg"><canvas className="hero-rain-canvas" /><div className="hero-blob b1" /><div className="hero-blob b2" /></div>
      <div className="hero-left">
        <div className="hero-tag">🔎 Tra cứu</div>
        <h1 className="hero-title">Từ Điển Thông Minh</h1>
        <p className="hero-sub">Tra cứu với đầy đủ nghĩa, giải thích &amp; ví dụ</p>
      </div>
      <div className="hero-right">
        <div className="hero-icon"><SearchIcon stroke="#fff" strokeWidth="1.5" width="52" height="52" /></div>
      </div>
    </div>
  );
}

function MatchList({ query, entries, onPick }) {
  return (
    <div className="result-card">
      <div className="r-count">Kết quả Việt → Hàn cho "<b>{query}</b>"{` (${entries.length} từ)`}</div>
      {entries.map((e) => (
        <button key={e.w} className="r-sense r-match" onClick={() => onPick(e.w)}>
          <div className="r-match-top"><span className="r-match-word">{plain(e.w)}</span>{e.t && <span className="r-match-pos">{plain(e.t)}</span>}</div>
          <div className="r-match-mean">{`🇻🇳 ${plain(e.m)}`}</div>
        </button>
      ))}
    </div>
  );
}

function WordCard({ view, uid, vocabulary: { saved, lists } }) {
  const translations = useTranslations(view);
  const [saving, setSaving] = useState(null); // nghĩa đang chọn thư mục
  const [busyKey, setBusyKey] = useState(null);
  const keyOf = (sense) => vocabKey(view.word, sense.meaning);
  const isSaved = (sense) => saved.has(keyOf(sense)) || saved.has(view.word);

  const run = async (key, job) => {
    setBusyKey(key);
    try { await job(); } catch { notify('error', 'Lỗi', 'Không lưu được thay đổi. Vui lòng thử lại.'); }
    setBusyKey(null);
  };
  const toggle = (sense) => {
    if (!uid) { notify('warning', 'Yêu cầu đăng nhập', 'Vui lòng đăng nhập để lưu từ!'); return; }
    if (isSaved(sense)) run(keyOf(sense), () => removeWord(uid, keyOf(sense), view.word));
    else setSaving(sense);
  };
  const save = (sense, listName) => {
    setSaving(null);
    run(keyOf(sense), async () => {
      // Lưu kèm 1 câu ví dụ ngẫu nhiên, có bản dịch nếu dịch kịp trong 1,5 giây
      const all = view.senses.flatMap((s) => s.examples);
      const pick = all[Math.floor(Math.random() * all.length)];
      const vi = pick && (pick.vi || await Promise.race([translate(pick.ko), new Promise((r) => { setTimeout(r, 1500, ''); })]));
      await saveWord(uid, keyOf(sense), { word: view.word, meaning: sense.meaning, listName, example: pick && { ko: pick.ko, vi } });
      window.Swal.fire({ icon: 'success', title: 'Đã lưu!', text: `"${view.word}" → ${listName}`, timer: 1500, showConfirmButton: false });
    });
  };

  return (
    <div className="result-card">
      <div className="r-header">
        <span className="r-word">{view.word}</span>
        {view.pos && <span className="r-pos">{view.pos}</span>}
        <button className="r-speak" aria-label="Nghe phát âm" onClick={() => speak(view.word)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
        </button>
      </div>
      {view.senses.map((sense, i) => (
        <div className="r-sense" key={i}>
          <div className="r-sense-top">
            <div className="r-sense-main">
              <div className="r-label">{`NGHĨA ${i + 1}`}</div>
              <div className="r-mean">{sense.meaning}</div>
              {sense.definition && <div className="r-def">{sense.definition}</div>}
            </div>
            <Star on={isSaved(sense)} busy={busyKey === keyOf(sense)} onClick={() => toggle(sense)} />
          </div>
          {sense.examples.map((x, j) => (
            <div className="r-ex" key={j}>{x.ko}{translations[x.ko] && <span className="r-ex-vi">{translations[x.ko]}</span>}</div>
          ))}
        </div>
      ))}
      {view.definition && <div className="r-kdef"><b>한국어 정의</b><br />{view.definition}</div>}
      <div className="r-source">{`📚 ${view.source}`}</div>
      {saving && (
        <SaveDialog word={view.word} lists={lists} onCreate={(name) => addList(uid, name)} onSave={(name) => save(saving, name)} onClose={() => setSaving(null)} />
      )}
    </div>
  );
}

function Star({ on, busy, onClick }) {
  const label = on ? 'Bỏ lưu' : 'Lưu vào sổ từ';
  return (
    <button className="r-save-btn" style={{ color: on ? '#f59e0b' : '#cbd5e1' }} title={label} aria-label={label} aria-pressed={on} disabled={busy} onClick={onClick}>
      {busy ? '⏳' : on ? '★' : '☆'}
    </button>
  );
}
