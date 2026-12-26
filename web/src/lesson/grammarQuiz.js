// Bộ chạy bài tập nằm sẵn trong HTML ngữ pháp (định dạng của grammar-library.js): mc, tf, fill, match.
// HTML do giáo viên soạn, React không quản → gắn trực tiếp vào phần tử.
export function startGrammarQuiz(sec) {
    const qs = sec.querySelectorAll('.quiz-q');
    let correct = 0, answered = 0;
    const done = (ok, q) => {
        if (q.classList.contains('answered')) return;
        if (ok) correct++;
        answered++;
        const fb = q.querySelector('.quiz-feedback');
        if (fb) { fb.textContent = ok ? '✅ Chính xác!' : '❌ Chưa đúng rồi!'; fb.className = 'quiz-feedback show ' + (ok ? 'ok' : 'fail'); }
        const ex = q.querySelector('.quiz-explain'); if (ex) ex.classList.add('show');
        q.classList.add('answered');
        const sc = sec.querySelector('.quiz-score');
        if (sc && answered >= qs.length) {
            const pct = Math.round(correct / qs.length * 100);
            sc.innerHTML = (pct >= 80 ? '🎉' : pct >= 50 ? '👍' : '💪') + ` Kết quả: <strong>${correct}/${qs.length}</strong> câu đúng (${pct}%)`;
            sc.classList.add('show');
        }
    };
    qs.forEach(q => {
        const type = q.dataset.type || 'mc', ans = q.dataset.answer || '';
        if (type === 'mc' || type === 'tf') {
            const btns = q.querySelectorAll(type === 'mc' ? '.quiz-opt' : '.quiz-tf button');
            btns.forEach(b => b.addEventListener('click', () => {
                if (q.classList.contains('answered')) return;
                btns.forEach(x => { if (x.dataset.v === ans) x.classList.add('correct'); });
                if (b.dataset.v !== ans) b.classList.add('wrong');
                done(b.dataset.v === ans, q);
            }));
        } else if (type === 'fill') {
            const input = q.querySelector('.quiz-fill input'), btn = q.querySelector('.quiz-check-btn');
            const okList = ans.split('|').map(a => a.trim().toLowerCase());
            const check = () => {
                if (!input || q.classList.contains('answered') || !input.value.trim()) return;
                const ok = okList.includes(input.value.trim().toLowerCase());
                input.classList.add(ok ? 'correct' : 'wrong'); input.readOnly = true;
                if (!ok) { const s = document.createElement('span'); s.className = 'ex-fixed'; s.textContent = '→ ' + okList[0]; input.parentNode.appendChild(s); }
                done(ok, q);
            };
            if (btn) btn.addEventListener('click', check);
            if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
        } else if (type === 'match') {
            const items = q.querySelectorAll('.quiz-match-item');
            const total = q.querySelectorAll('.quiz-match-item[data-side="l"]').length;
            let sel = null, matched = 0, mistakes = 0;
            items.forEach(it => it.addEventListener('click', () => {
                if (it.classList.contains('matched')) return;
                if (!sel || sel.dataset.side === it.dataset.side) {
                    if (sel) sel.classList.remove('selected');
                    sel = it; it.classList.add('selected'); return;
                }
                if (sel.dataset.pair === it.dataset.pair) {
                    sel.classList.remove('selected'); sel.classList.add('matched'); it.classList.add('matched');
                    if (++matched >= total) done(mistakes === 0, q);
                } else {
                    mistakes++;
                    const a = sel; a.classList.add('wrong-flash'); it.classList.add('wrong-flash');
                    setTimeout(() => { a.classList.remove('wrong-flash', 'selected'); it.classList.remove('wrong-flash'); }, 500);
                }
                sel = null;
            }));
        }
    });
}
