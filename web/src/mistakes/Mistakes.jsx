import { useEffect, useMemo, useState } from 'react';
import { fieldValue, useUid, userDoc } from '../shared/firebase.js';
import { Icon, Tile } from '../shared/icons.jsx';
import { plain } from '../shared/text.js';
import {
  FILTERS, ago, inSource, inStatus, listFor, millis, refLabel, reviewQueue, reviewUpdate, sourceInfo, sourceOf, summary,
} from './logic.js';
import { AnswerBox, Explanation, Options, Question, SourceBadge, StreakPill } from './parts.jsx';
import Review from './Review.jsx';

const mistakesOf = (uid) => userDoc(uid).collection('mistakes');

export default function Mistakes() {
  const uid = useUid();
  const [items, setItems] = useState(null); // null = đang tải
  const [error, setError] = useState('');
  const [status, setStatus] = useState('need');
  const [source, setSource] = useState('all');
  const [queue, setQueue] = useState(null); // khác null = đang ôn

  useEffect(() => {
    setItems(null);
    setError('');
    setQueue(null);
    if (!uid) return undefined;
    return mistakesOf(uid).onSnapshot(
      (snap) => { const list = []; snap.forEach((d) => list.push({ ...d.data(), id: d.id })); setItems(list); },
      (err) => setError(err.message),
    );
  }, [uid]);

  const nextQueue = useMemo(() => reviewQueue(items || [], source), [items, source]);

  const saveResult = (item, ok) => {
    mistakesOf(uid).doc(item.id).update(reviewUpdate(item, ok, fieldValue()))
      .catch((e) => console.warn('[Mistakes] Lưu kết quả ôn lỗi:', e && e.message));
  };
  const remove = async (id) => {
    const answer = await window.Swal.fire({
      title: 'Xoá câu này khỏi sổ?', text: 'Thao tác này không thể hoàn tác.', icon: 'warning', showCancelButton: true,
      confirmButtonText: 'Xoá', cancelButtonText: 'Huỷ', confirmButtonColor: '#e11d48', customClass: { popup: 'lx-swal' },
    });
    if (!answer.isConfirmed) return;
    mistakesOf(uid).doc(id).delete()
      .catch(() => window.Swal.fire({ icon: 'error', title: 'Không xoá được', text: 'Vui lòng kiểm tra mạng rồi thử lại.', customClass: { popup: 'lx-swal' } }));
  };

  return (
    <div className="mk-page lx">
      <div className="lx-glass lx-in">
        <section className="lx-banner coral">
          <div className="mk-hero">
            <div>
              <span className="lx-eyebrow"><span><Icon name="sparkle" /></span>Ôn luyện thông minh</span>
              <h1>Sổ Câu Sai</h1>
              <p>Mọi câu bạn làm sai trong đề thi và bài tập được lưu lại tự động. Trả lời đúng <b>2 lần liên tiếp</b> là thuộc!</p>
            </div>
            <div className="mk-hero-art"><Icon name="notebook" /></div>
          </div>
          {uid && <Overview stats={summary(items || [])} loading={!items} queue={nextQueue} source={source} onStart={() => setQueue(nextQueue)} />}
        </section>

        {uid === null && (
          <div className="lx-card">
            <Empty icon="lock" tone="navy" title="Bạn chưa đăng nhập" text="Vui lòng đăng nhập để xem Sổ câu sai của bạn." />
          </div>
        )}
        {uid && (
          <List items={items} error={error} status={status} source={source} onStatus={setStatus} onSource={setSource} onRemove={remove} />
        )}
      </div>
      {queue && (
        <Review
          queue={queue} onAnswer={saveResult} onClose={() => setQueue(null)}
          onDone={(result) => { setQueue(null); celebrate(result); }}
        />
      )}
    </div>
  );
}

function Overview({ stats, loading, queue, source, onStart }) {
  const hint = queue.length
    ? `${queue.length} câu${source !== 'all' ? ` · ${sourceInfo(source).label}` : ''} · khoảng ${Math.max(1, Math.round(queue.length * 0.75))} phút`
    : 'Không còn câu nào cần ôn';
  return (
    <div>
      <div className="mk-hero-bottom">
        <div className="lx-bstats">
          <Stat label="Cần ôn" value={stats.need} />
          <Stat label="Đã thuộc" value={stats.mastered} />
          <Stat label="7 ngày qua" value={stats.week} />
        </div>
        <div className="mk-cta">
          <button className="lx-btn lx-btn-white" disabled={!queue.length} onClick={onStart}>
            {loading ? 'Đang tải…' : queue.length ? <><Icon name="play" />Ôn tập ngay</> : <><Icon name="checkCircle" />Đã ôn hết</>}
          </button>
          <small>{loading ? '' : hint}</small>
        </div>
      </div>
      <div className="mk-master">
        <div className="mk-master-top"><span>Tiến độ làm chủ</span><span>{`${stats.percent}%`}</span></div>
        <div className="lx-track"><div style={{ width: `${stats.percent}%` }} /></div>
      </div>
    </div>
  );
}

const Stat = ({ label, value }) => (
  <div className="lx-bstat"><div className="lx-bstat-l">{label}</div><div className="lx-bstat-v">{value}</div></div>
);

const Empty = ({ icon, tone, title, text }) => (
  <div className="lx-empty"><Tile name={icon} tone={tone} size="lg" /><b>{title}</b><span>{text}</span></div>
);

function List({ items, error, status, source, onStatus, onSource, onRemove }) {
  const [opened, setOpened] = useState({}); // giữ ở đây để đổi bộ lọc rồi quay lại vẫn còn mở
  const toggle = (id) => setOpened((o) => ({ ...o, [id]: !o[id] }));
  const list = listFor(items || [], status, source);
  const pool = inStatus(items || [], status);
  return (
    <section className="lx-card">
      <div className="mk-list-head">
        <div className="lx-sec">
          <Tile name="list" tone="blue" size="sm" />
          <div>
            <div className="lx-sec-t">Danh sách câu sai</div>
            <div className="lx-sec-s">{items ? `${list.length} câu ${status === 'need' ? 'đang chờ ôn' : 'đã thuộc'}` : ''}</div>
          </div>
        </div>
        <div className="lx-seg">
          <button className={status === 'need' ? 'active' : ''} onClick={() => onStatus('need')}>Cần ôn</button>
          <button className={status === 'mastered' ? 'active' : ''} onClick={() => onStatus('mastered')}>Đã thuộc</button>
        </div>
      </div>
      {items && (
        <div className="lx-chips mk-filters">
          {FILTERS.map((f) => {
            const info = f === 'all' ? null : sourceInfo(f);
            return (
              <button key={f} className={`lx-chip${f === source ? ' active' : ''}${info ? '' : ' plain'}`} onClick={() => onSource(f)}>
                {info && <Tile name={info.icon} tone={info.tone} />}
                {info ? info.label : 'Tất cả'}
                <span className="lx-count">{inSource(pool, f).length}</span>
              </button>
            );
          })}
        </div>
      )}
      {error ? <Empty icon="alert" tone="coral" title="Không tải được Sổ câu sai" text={error} />
        : items && !list.length ? <EmptyList status={status} hasAny={items.length > 0} />
          : list.map((m) => <Item key={m.id} item={m} open={!!opened[m.id]} onToggle={toggle} onRemove={onRemove} />)}
    </section>
  );
}

function EmptyList({ status, hasAny }) {
  if (status === 'mastered') return <Empty icon="sparkle" tone="violet" title="Chưa có câu nào đã thuộc" text="Câu được trả lời đúng 2 lần liên tiếp sẽ chuyển sang đây." />;
  return hasAny
    ? <Empty icon="trophy" tone="amber" title="Tuyệt vời, không còn câu cần ôn!" text="Bạn đã xử lý hết các câu sai trong mục này." />
    : <Empty icon="inbox" tone="blue" title="Sổ còn trống" text="Hãy làm một đề thi hoặc bài tập — câu sai sẽ được lưu vào đây tự động." />;
}

function Item({ item, open, onToggle, onRemove }) {
  const src = sourceOf(item);
  const info = sourceInfo(src);
  const label = refLabel(item);
  const lastWrong = millis(item.lastWrongAt);
  return (
    <article className={`mk-item${open ? ' open' : ''}`}>
      <Tile name={info.icon} tone={info.tone} />
      <div className="mk-body">
        <div className="mk-top">
          <SourceBadge source={src} />
          {label && <span className="mk-ref">{label}</span>}
        </div>
        {!open && <div className="mk-preview">{plain(item.questionHtml).replace(/\s+/g, ' ').trim()}</div>}
        <div className="mk-meta">
          <span className="mk-pill red"><Icon name="x" />{`Sai ${item.wrongCount || 1} lần`}</span>
          {lastWrong > 0 && <span className="mk-pill"><Icon name="clock" />{ago(lastWrong)}</span>}
          <StreakPill item={item} />
        </div>
      </div>
      <div className="mk-actions">
        <button className={`lx-btn lx-btn-sm${open ? ' lx-btn-soft' : ''}`} aria-expanded={open} onClick={() => onToggle(item.id)}>
          <Icon name={open ? 'chevUp' : 'eye'} />{open ? 'Thu gọn' : 'Lời giải'}
        </button>
        {item.source === 'exam' && item.url && (
          <a className="lx-btn lx-btn-sm lx-btn-soft lx-icon-btn mk-sq" href={item.url} title="Mở đề gốc"><Icon name="external" /></a>
        )}
        <button className="lx-btn lx-btn-sm lx-btn-soft lx-btn-danger lx-icon-btn mk-sq" title="Xoá khỏi sổ" onClick={() => onRemove(item.id)}><Icon name="trash" /></button>
      </div>
      {open && <div className="mk-detail"><Solution item={item} /></div>}
    </article>
  );
}

function Solution({ item }) {
  return (
    <Question item={item}>
      {item.type === 'fill' ? (
        <>
          <AnswerBox item={item} />
          {item.userText && <div className="mk-was"><Icon name="x" />{`Bạn đã điền: “${item.userText}”`}</div>}
        </>
      ) : <Options item={item} picked={item.userIndex} revealed />}
      <Explanation item={item} />
    </Question>
  );
}

function celebrate({ right, mastered, total }) {
  window.Badges?.check({ force: true });
  if (mastered) window.confetti?.({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
  const perfect = right === total;
  // Chỉ chèn số vào HTML, không có dữ liệu người dùng
  window.Swal.fire({
    customClass: { popup: 'lx-swal' },
    html: `<div class="mk-sum">${window.UIIcons.tile(perfect ? 'trophy' : 'chart', perfect ? 'amber' : 'blue', 'lg')}`
      + `<h3>${perfect ? 'Xuất sắc!' : 'Kết quả buổi ôn'}</h3>`
      + `<div class="mk-sum-big">${right}<small> / ${total} câu đúng</small></div>`
      + `<p>${mastered ? `Bạn đã thuộc thêm <b>${mastered}</b> câu.<br>` : ''}Câu chưa thuộc sẽ được ưu tiên ở buổi ôn sau.</p></div>`,
    confirmButtonText: 'Tuyệt vời!',
  });
}
