// lesson/index.html?c=<giáo trình>: các bài của một giáo trình
import { Fragment, useEffect, useState } from 'react';
import { db } from '../shared/firebase.js';
import { INDEX, Message, Problem, isAdmin, openLogin, useUser } from './access.jsx';
import { LEVELS, lessonUrl, splitTitle, sum, visibleUnits } from './logic.js';
import { Empty } from './parts.jsx';

const cid = new URLSearchParams(window.location.search).get('c');

async function load(user) {
  const access = window.CurriculumAccess;
  try {
    const doc = await access.getWithAccess(user, cid, db().collection('curricula').doc(cid));
    if (!doc.exists) return { problem: { type: 'missing' } };
    return { cur: { ...doc.data(), id: doc.id, allowed: await access.allowedLessons(user, cid) } };
  } catch { return { problem: { type: 'denied' } }; }
}

export default function Curriculum() {
  const user = useUser();
  const [data, setData] = useState(null);
  useEffect(() => {
    if (user === undefined) return undefined;
    let stale = false;
    load(user).then((next) => { if (!stale) setData(next); });
    return () => { stale = true; };
  }, [user]);
  const cur = data?.cur;
  useEffect(() => { if (cur) document.title = `${cur.title} - Học theo giáo trình`; }, [cur]);

  return (
    <main className="cl-wrap">
      {!data && <Message icon="📚">Đang tải giáo trình…</Message>}
      {data?.problem && <Problem problem={data.problem} what="giáo trình" user={user} />}
      {cur && <Units cur={cur} user={user} />}
    </main>
  );
}

function Units({ cur, user }) {
  const units = visibleUnits(cur);
  const addToNotebook = () => (user ? window.CurriculumPersonal?.lessonDialog(cur) : openLogin());
  return (
    <>
      <nav className="cl-crumbs"><a href={INDEX}>📚 Giáo trình</a>{' › '}<span className="kr">{cur.title}</span></nav>
      <section className="cl-hero">
        <div className="eyebrow">{`${cur.icon || '📘'} ${LEVELS[cur.level] || 'Giáo trình'}`}</div>
        <h1 className="kr">{cur.title}</h1>
        {cur.description && <p className="sub">{cur.description}</p>}
        <div className="chips">
          <span className="cl-chip">{`📄 ${units.length} bài`}</span>
          <span className="cl-chip">{`🔤 ${sum(units, 'wordCount')} từ`}</span>
          <span className="cl-chip">{`📗 ${sum(units, 'grammarCount')} ngữ pháp`}</span>
        </div>
        <div className="nav">
          {units.length > 0 && <a className="cl-btn" href={lessonUrl(cur.id, units[0].id)}>▶ Bắt đầu học</a>}
          <button className="cl-btn" onClick={addToNotebook}>＋ Thêm vào Sổ từ</button>
          {isAdmin(user) && <a className="cl-btn" href="admin.html">✎ Soạn</a>}
        </div>
      </section>
      <div className="cl-panel cl-section">
        {units.map((u, i) => {
          const { main, sub } = splitTitle(u.title);
          return (
            <Fragment key={u.id}>
              {u.stage && u.stage !== units[i - 1]?.stage && <div className="cl-stage">{u.stage}</div>}
              <a className="cl-lrow" href={lessonUrl(cur.id, u.id)}>
                <span className="no">{u.no}</span>
                <span className="t kr">{main}{sub && <><br /><small className="cl-lsub">{sub}</small></>}</span>
                <span className="c">{`${u.wordCount || 0} từ · ${u.grammarCount || 0} NP${u.dialogueCount ? ` · ${u.dialogueCount} HT` : ''}`}</span>
              </a>
            </Fragment>
          );
        })}
        {!units.length && <Empty icon="📭">{cur.allowed ? 'Lớp của bạn chưa được giao bài nào trong giáo trình này.' : 'Giáo trình chưa có bài.'}</Empty>}
      </div>
    </>
  );
}
