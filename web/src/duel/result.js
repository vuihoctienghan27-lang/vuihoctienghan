// Bảng kết quả dùng chung cho kéo co và ninja (duel-tug.js, duel-ninja.js gọi qua ctx.resultHtml).
const TITLES = { win: 'Chiến thắng!', lose: 'Bạn thua rồi', draw: 'Hoà!' };
const ICONS = { win: 'trophy', lose: 'shield', draw: 'swords' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`);

// me, op: { name, score, note }. rows: [{ word, meaning, who: 'me' | 'op' | null }]. nobody: chữ ghi khi không ai được điểm
export function resultHtml({ outcome, sub, me, op, rows, reviewTitle, nobody }) {
  const side = (who, p) => `<div class="du-side ${who}"><span>${esc(p.name)}</span><b>${p.score}</b>${p.note ? `<small>${esc(p.note)}</small>` : ''}</div>`;
  const label = { me: 'Bạn', op: esc(op.name) };
  return `
    <section class="lx-banner duel du-res ${outcome}">
      ${window.UIIcons.tile(ICONS[outcome], 'violet', 'lg')}
      <h2 class="du-res-title">${TITLES[outcome]}</h2>
      <p class="du-res-sub">${esc(sub)}</p>
      <div class="du-final">${side('me', me)}<i aria-hidden="true">–</i>${side('op', op)}</div>
      <div id="duReward" class="du-reward"></div>
      <div class="du-actions">
        <button class="lx-btn du-primary" onclick="Duel.rematch()">Đấu lại</button>
        <button class="lx-btn" onclick="Duel.toLobby()">Về sảnh</button>
      </div>
    </section>
    <section class="lx-card">
      <h3 class="du-h">${esc(reviewTitle)}</h3>
      <ol class="du-review">${rows.map((r) => `<li><b lang="ko">${esc(r.word)}</b><span>${esc(r.meaning)}</span><em class="${r.who || 'none'}">${label[r.who] || esc(nobody)}</em></li>`).join('')}</ol>
    </section>`;
}
