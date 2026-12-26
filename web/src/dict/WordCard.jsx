import { useRef, useState } from 'react';
import { speak } from '../shared/speak.js';
import SaveDialog from './SaveDialog.jsx';
import { isBlank, levelName, posName, vocabKey } from './logic.js';
import { translate, useTranslations } from './translate.js';
import { addList, removeWord, saveWord } from './vocabulary.js';

const notify = (icon, title, text) => window.Swal.fire({ icon, title, text, confirmButtonText: 'OK' });

export default function WordCard({ view, uid, vocabulary: { saved, lists } }) {
  const { groups } = view;
  const many = groups.length > 1;
  const first = many ? 3 : 5; // số nghĩa hiện sẵn trong mỗi nhóm
  const [opened, setOpened] = useState(() => new Set());
  // Chỉ thừa 1 nghĩa thì hiện luôn, khỏi bắt bấm nút
  const shownIn = (g) => (opened.has(g) || groups[g].senses.length <= first + 1 ? groups[g].senses : groups[g].senses.slice(0, first));
  const translations = useTranslations(groups.flatMap((_, g) => shownIn(g)).flatMap((s) => s.examples));
  const sections = useRef([]);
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
      // Lưu kèm 1 câu ví dụ của đúng nghĩa này (không có thì lấy của nghĩa khác), có bản dịch nếu dịch kịp trong 1,5 giây
      const all = sense.examples.length ? sense.examples : view.senses.flatMap((s) => s.examples);
      const pick = all[Math.floor(Math.random() * all.length)];
      const vi = pick && (translations[pick.ko] || pick.vi || await Promise.race([translate(pick.ko), new Promise((r) => { setTimeout(r, 1500, ''); })]));
      await saveWord(uid, keyOf(sense), { word: view.word, meaning: sense.meaning, listName, example: pick && { ko: pick.ko, vi } });
      window.Swal.fire({ icon: 'success', title: 'Đã lưu!', text: `"${view.word}" → ${listName}`, timer: 1500, showConfirmButton: false });
    });
  };
  const jump = (g) => sections.current[g].scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  return (
    <article className="d-card">
      <div className="d-head">
        <h2 className="d-word" lang="ko">{view.word}</h2>
        <SpeakButton text={view.word} label="Nghe phát âm" />
      </div>
      {!many && <Meta group={groups[0]} />}
      {many && (
        <nav className="d-chips d-jump" aria-label="Các từ đồng âm">
          {groups.map((group, g) => (
            <button key={g} className="d-chip" onClick={() => jump(g)}>{g + 1}<small>{titleOf(group.senses[0])}</small></button>
          ))}
        </nav>
      )}
      {groups.map((group, g) => {
        const shown = shownIn(g);
        return (
          <section className="d-group" key={g} ref={(el) => { sections.current[g] = el; }}>
            {many && <div className="d-group-head"><h3 lang="ko">{view.word}<sup>{g + 1}</sup></h3><Meta group={group} /></div>}
            {group.definition && <p className="d-kdef" lang="ko">{group.definition}</p>}
            <ol className="d-senses">
              {shown.map((sense, i) => (
                <li key={i}>
                  <span className="d-num">{i + 1}</span>
                  <div>
                    <p className="d-mean">{titleOf(sense)}</p>
                    {sense.definition && !isBlank(sense.meaning) && <p className="d-def">{sense.definition}</p>}
                  </div>
                  <SaveButton on={isSaved(sense)} busy={busyKey === keyOf(sense)} onClick={() => toggle(sense)} />
                  {sense.examples.length > 0 && (
                    <div className="d-exs">
                      {sense.examples.map((x, j) => (
                        <div className="d-ex" key={j}>
                          <SpeakButton text={x.ko} label="Nghe câu ví dụ" small />
                          <div><div lang="ko">{x.ko}</div>{translations[x.ko] && <span>{translations[x.ko]}</span>}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {shown.length < group.senses.length && (
              <button className="d-more" onClick={() => setOpened(new Set(opened).add(g))}>{`Xem thêm ${group.senses.length - shown.length} nghĩa`}</button>
            )}
          </section>
        );
      })}
      <p className="d-source">{`Nguồn: ${view.source}`}</p>
      {saving && (
        <SaveDialog word={view.word} lists={lists} onCreate={(name) => addList(uid, name)} onSave={(name) => save(saving, name)} onClose={() => setSaving(null)} />
      )}
    </article>
  );
}

const titleOf = (sense) => (isBlank(sense.meaning) && sense.definition ? sense.definition : sense.meaning);

function Meta({ group }) {
  const pos = posName(group.pos);
  const level = levelName(group.level);
  if (!pos && !level) return null;
  return <div className="d-meta">{pos && <b>{pos}</b>}{pos && pos !== group.pos && <span lang="ko">{group.pos}</span>}{level && <span>{level}</span>}</div>;
}

function SpeakButton({ text, label, small }) {
  const size = small ? 17 : 22;
  return (
    <button className="d-icon" aria-label={label} title={label} onClick={() => speak(text)}>
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
    </button>
  );
}

function SaveButton({ on, busy, onClick }) {
  return (
    <button className="d-save" title={on ? 'Bỏ lưu' : 'Lưu vào sổ từ'} aria-pressed={on} disabled={busy} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21Z" /></svg>
      {on ? 'Đã lưu' : 'Lưu'}
    </button>
  );
}
