/* ==========================================================================
   TRANSCRIPT-PANEL.JS — Bảng lời thoại trong cột phải (tab cạnh "Câu hỏi")

   - Nạp SAU navigator.js; đọc window.TRANSCRIPT_DATA. Thay cho dòng phụ đề
     dưới thanh audio (trang dùng bảng này không nạp transcript.js).
   - Nút CC trên thanh audio mở / đóng tab "Lời thoại".
   - Bấm ▶ / chỗ trống của dòng → nghe từ câu đó; bấm vào chữ → tra từ
     (khi tắt tra từ thì bấm đâu cũng tua).
   - Có trường `vi` thì tab "Lời thoại" có thêm nút VN bật/tắt bản dịch (mặc định tắt, nhớ lựa chọn).
   - Ẩn hoàn toàn khi thi thử (body.audio-exam-locked do audio.js gắn).
   ========================================================================== */

(function () {
    'use strict';

    const CSS = `
        .nav-tabs { display: flex; gap: 4px; padding: 8px 10px 0; flex-shrink: 0; border-bottom: 1px solid #e5e7eb; }
        .nav-tab { flex: 1; border: 0; background: none; padding: 8px; cursor: pointer; font: 700 .85em 'Pretendard','Inter',sans-serif; color: #64748b; border-bottom: 3px solid transparent; }
        .nav-tab.active { color: #1d4ed8; border-bottom-color: #2563eb; }
        .nav-transcript { display: none; position: relative; overflow-y: auto; overscroll-behavior: contain; flex: 0 0 auto; height: 55vh; }
        #question-nav-panel.show-transcript .nav-transcript { display: block; }
        #question-nav-panel.show-transcript .nav-grid,
        #question-nav-panel.show-transcript .nav-legend { display: none; }
        .trp-chapter { position: sticky; top: 0; z-index: 1; padding: 6px 12px; background: #f1f5f9; font-size: .7em; font-weight: 800; color: #2563eb; }
        .trp-line { display: flex; align-items: flex-start; gap: 6px; margin: 2px 8px; padding: 7px 8px; border-radius: 12px; cursor: pointer; transition: background .2s, box-shadow .2s; }
        .trp-line:hover { background: #f1f5f9; }
        .trp-play { flex-shrink: 0; width: 22px; height: 24px; border: 0; background: none; padding: 0; cursor: pointer; font-size: .65em; color: #94a3b8; display: flex; align-items: center; justify-content: center; }
        .trp-line:hover .trp-play { color: #2563eb; }
        .trp-body { flex: 1; min-width: 0; font-size: .9em; line-height: 1.6; color: #475569; word-break: keep-all; }

        /* Câu đang phát: thẻ xanh đậm, chữ trắng to hơn, cột sóng nhảy theo */
        .trp-line.active { background: #2563eb; box-shadow: 0 8px 18px -8px rgba(37,99,235,.75); margin-top: 6px; margin-bottom: 6px; padding-top: 11px; padding-bottom: 11px; }
        .trp-line.active .trp-body { font-size: 1.04em; font-weight: 700; }
        .trp-line.active .trp-body, .trp-line.active .trp-body * { color: #fff !important; }
        .trp-eq { display: none; align-items: flex-end; gap: 2px; height: 13px; }
        .trp-eq i { width: 3px; height: 100%; border-radius: 2px; background: #fff; transform-origin: bottom; transform: scaleY(.4); animation: trp-eq .8s ease-in-out infinite alternate; animation-play-state: paused; }
        .trp-eq i:nth-child(2) { animation-delay: -.5s; }
        .trp-eq i:nth-child(3) { animation-delay: -.25s; }
        .nav-transcript.playing .trp-eq i { animation-play-state: running; }
        .trp-line.active .trp-icon { display: none; }
        .trp-line.active .trp-eq { display: flex; }
        @keyframes trp-eq { from { transform: scaleY(.25); } to { transform: scaleY(1); } }
        @media (prefers-reduced-motion: reduce) { .trp-eq i { animation: none; } }

        /* Bản dịch tiếng Việt: nút VN nằm ngay trong tab Lời thoại */
        .nav-tab-cell { flex: 1; display: flex; align-items: center; border-bottom: 3px solid transparent; }
        .nav-tab-cell .nav-tab { border-bottom: 0; }
        .nav-tab-cell:has(.nav-tab.active) { border-bottom-color: #2563eb; }
        .trp-vn { display: none; flex-shrink: 0; margin-right: 4px; height: 22px; padding: 0 7px; border: 1px solid #cbd5e1; border-radius: 6px; background: none; cursor: pointer; font: 800 11px 'Pretendard','Inter',sans-serif; letter-spacing: .5px; color: #64748b; }
        .trp-vn[aria-pressed="true"] { background: #2563eb; border-color: #2563eb; color: #fff; }
        #question-nav-panel.show-transcript .trp-vn { display: block; }
        .trp-vi { display: none; margin-top: 2px; font-size: .88em; font-weight: 400; color: #64748b; word-break: normal; }
        .nav-transcript.show-vi .trp-vi { display: block; }
        .trp-line.active .trp-vi { opacity: .9; }
        body.dark-mode .trp-vn { border-color: #475569; color: #cbd5e1; }
        body.dark-mode .trp-vn[aria-pressed="true"] { border-color: #2563eb; color: #fff; }
        body.dark-mode .trp-vi { color: #94a3b8; }

        /* Nút CC trên thanh audio */
        #btn-cc { font-weight: 800; font-size: 11px; letter-spacing: .5px; color: #64748b; border: 1px solid rgba(100,116,139,.25); border-radius: 6px; min-width: 30px; height: 30px; padding: 0 6px; }
        #btn-cc.active { background: #eff6ff; color: #2563eb; border-color: rgba(37,99,235,.35); box-shadow: 0 0 0 2px rgba(37,99,235,.15); }
        body.dark-mode #btn-cc { color: #cbd5e1; border-color: rgba(255,255,255,.2); }
        body.dark-mode #btn-cc.active { background: rgba(59,130,246,.2); color: #93c5fd; border-color: rgba(147,197,253,.4); }
        body.dark-mode .nav-tabs { border-color: #334155; }
        body.dark-mode .nav-tab.active { color: #93c5fd; }
        body.dark-mode .trp-chapter { background: #0f172a; color: #93c5fd; }
        body.dark-mode .trp-line:hover { background: #273449; }
        body.dark-mode .trp-line.active { background: #2563eb; }
        body.dark-mode .trp-body { color: #cbd5e1; }

        /* Đang thi: không có tab, không có lời thoại */
        body.audio-exam-locked .nav-tabs, body.audio-exam-locked #question-nav-panel .nav-transcript { display: none !important; }
        body.audio-exam-locked #question-nav-panel.show-transcript .nav-grid { display: grid; }
        body.audio-exam-locked #question-nav-panel.show-transcript .nav-legend { display: flex; }

        /* Điện thoại: tab Lời thoại là bảng nửa dưới màn hình, vẫn thấy đề phía trên */
        @media (max-width: 767px) {
            .nav-transcript { flex: 1 1 auto; height: auto !important; min-height: 0; }
            body:not(.audio-exam-locked) #question-nav-panel.show-transcript { top: 45%; height: 55%; border-radius: 16px 16px 0 0; }
            .trp-play { width: 30px; height: 30px; }
        }
    `;

    document.addEventListener('DOMContentLoaded', function () {
        const data = window.TRANSCRIPT_DATA;
        const panel = document.getElementById('question-nav-panel');
        const grid = document.getElementById('nav-grid-content');
        if (!data || !data.length || !panel || !grid) return;

        const style = document.createElement('style');
        style.textContent = CSS;
        document.head.appendChild(style);

        const tabs = document.createElement('div');
        tabs.className = 'nav-tabs';
        tabs.innerHTML =
            '<button type="button" class="nav-tab active" data-tab="questions">Câu hỏi</button>' +
            '<button type="button" class="nav-tab" data-tab="transcript">Lời thoại</button>';
        panel.querySelector('.nav-panel-header').after(tabs);

        const list = document.createElement('div');
        list.className = 'nav-transcript';
        grid.after(list);

        // ===== Dựng danh sách =====
        const rows = [];
        let chapter = null;
        data.forEach(function (cue, i) {
            if (cue.chapter !== chapter) {
                chapter = cue.chapter;
                const head = document.createElement('div');
                head.className = 'trp-chapter';
                head.textContent = chapter || '';
                list.appendChild(head);
            }
            const row = document.createElement('div');
            row.className = 'trp-line';
            row.dataset.i = i;
            row.innerHTML =
                '<button type="button" class="trp-play" aria-label="Nghe từ câu này">' +
                    '<span class="trp-icon">▶</span><span class="trp-eq"><i></i><i></i><i></i></span></button>' +
                '<div class="trp-body"><span class="trp-text"></span></div>';
            row.querySelector('.trp-text').textContent = cue.text;
            if (cue.vi) {
                const vi = document.createElement('div');
                vi.className = 'trp-vi';
                vi.lang = 'vi';
                vi.textContent = cue.vi;
                row.querySelector('.trp-body').appendChild(vi);
            }
            list.appendChild(row);
            rows.push(row);
        });

        // Nút VN trong tab Lời thoại: bật / tắt bản dịch
        if (data.some(cue => cue.vi)) {
            const tab = tabs.querySelector('[data-tab="transcript"]');
            const cell = document.createElement('div');
            cell.className = 'nav-tab-cell';
            const vn = document.createElement('button');
            vn.type = 'button';
            vn.className = 'trp-vn';
            vn.textContent = 'VN';
            tab.replaceWith(cell);
            cell.append(tab, vn);

            let on = false;
            try { on = localStorage.getItem('transcriptShowVi') === '1'; } catch (_) {}
            const apply = function () {
                list.classList.toggle('show-vi', on);
                vn.setAttribute('aria-pressed', on);
                vn.title = on ? 'Ẩn tiếng Việt' : 'Hiện tiếng Việt';
            };
            apply();
            vn.addEventListener('click', function (e) {
                e.stopPropagation(); // không để cú bấm lan ra ngoài (đóng popup / mở tra từ)
                on = !on;
                apply();
                try { localStorage.setItem('transcriptShowVi', on ? '1' : '0'); } catch (_) {}
                active = -1; userScrolledAt = 0; sync(); // chiều cao dòng đổi → canh lại câu đang đọc
            });
        }

        const cc = document.getElementById('btn-cc');
        const isShowing = () => panel.classList.contains('open') && panel.classList.contains('show-transcript');

        function updateCC() {
            if (!cc) return;
            const on = isShowing();
            cc.classList.toggle('active', on);
            cc.setAttribute('aria-pressed', on);
            cc.title = on ? 'Đóng lời thoại (CC)' : 'Xem lời thoại (CC)';
        }

        function showTab(transcript) {
            panel.classList.toggle('show-transcript', transcript);
            tabs.querySelectorAll('.nav-tab').forEach(t =>
                t.classList.toggle('active', (t.dataset.tab === 'transcript') === transcript));
            if (transcript) { active = -1; userScrolledAt = 0; sync(); }
            updateCC();
        }

        tabs.addEventListener('click', function (e) {
            const tab = e.target.closest('.nav-tab');
            if (tab) showTab(tab.dataset.tab === 'transcript');
        });

        // CC: mở tab Lời thoại (mở luôn cột nếu đang đóng); bấm lần nữa → về Câu hỏi
        if (cc) cc.addEventListener('click', function (e) {
            e.stopPropagation();
            if (isShowing()) { showTab(false); return; }
            if (!panel.classList.contains('open') && window._navToggle) window._navToggle();
            if (panel.classList.contains('open')) showTab(true);
        });

        // Đóng cột → lần mở sau quay về tab Câu hỏi
        let wasOpen = panel.classList.contains('open');
        new MutationObserver(function () {
            const open = panel.classList.contains('open');
            if (open === wasOpen) return;
            wasOpen = open;
            if (!open) showTab(false);
            else updateCC();
        }).observe(panel, { attributes: true, attributeFilter: ['class'] });
        updateCC();

        // ===== Bấm dòng để tua =====
        list.addEventListener('click', function (e) {
            const row = e.target.closest('.trp-line');
            if (!row) return;
            // Bấm vào chữ khi đang bật tra từ → để hover-lookup xử lý, không tua
            if (e.target.closest('.trp-text') && !document.body.classList.contains('vocab-disabled')) return;
            e.stopPropagation();
            userScrolledAt = 0;
            if (window.seekToLine) window.seekToLine(data[Number(row.dataset.i)].start);
        });

        // ===== Tô câu đang đọc + tự cuộn =====
        let active = -1;
        let userScrolledAt = 0;
        ['wheel', 'touchmove', 'mousedown'].forEach(type =>
            list.addEventListener(type, () => { userScrolledAt = Date.now(); }, { passive: true }));

        function currentTime() {
            const p = window.ytPlayer;
            if (!p || typeof p.getCurrentTime !== 'function') return null;
            const t = p.getCurrentTime();
            return typeof t === 'number' && !isNaN(t) ? t : null;
        }

        function sync() {
            const t = currentTime();
            if (t === null) return;

            list.classList.toggle('playing', window.ytPlayer.getPlayerState() === 1);

            if (!panel.classList.contains('show-transcript')) return;
            // Câu cuối cùng đã bắt đầu — giữ nguyên trong lúc im lặng giữa hai câu
            let lo = 0, hi = data.length - 1, found = -1;
            while (lo <= hi) {
                const mid = (lo + hi) >> 1;
                if (data[mid].start <= t + 0.05) { found = mid; lo = mid + 1; }
                else hi = mid - 1;
            }
            if (found === active) return;
            if (active >= 0) rows[active].classList.remove('active');
            active = found;
            if (found < 0) return;
            const row = rows[found];
            row.classList.add('active');
            // Chỉ cuộn trong khung, không cuộn trang; nhường khi người dùng đang tự xem
            if (Date.now() - userScrolledAt > 4000) {
                list.scrollTop = row.offsetTop - list.clientHeight / 3;
            }
        }

        // ===== Làm đậm từ khóa của đáp án đúng trong lời thoại sau khi chọn đáp án =====
        function clearKw() {
            list.querySelectorAll('.trp-kw-row').forEach(function (r) {
                r.classList.remove('trp-kw-row');
                r.querySelector('.trp-text').textContent = data[+r.dataset.i].text;
            });
        }
        function esc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
        function markKeywords(block) {
            const ic = block.querySelector('.speaker-icon');
            const m = ic && /playQuestionAudio\(\s*([\d.]+)\s*,\s*([\d.]+)/.exec(ic.getAttribute('onclick') || '');
            const ok = block.querySelector('.option.correct');
            if (!m || !ok) return;
            const s0 = +m[1], e0 = +m[2];
            const words = (ok.textContent.replace(/[①②③④]/g, '').match(/[가-힣]{2,}/g) || [])
                .map(function (w) { return w.length > 2 ? w.slice(0, -1) : w; });
            if (!words.length) return;
            const re = new RegExp('(' + words.map(esc).join('|') + ')', 'g');
            clearKw();
            data.forEach(function (cue, i) {
                if (cue.start < s0 - 0.5 || cue.start > e0) return;
                if (!re.test(cue.text)) { re.lastIndex = 0; return; }
                re.lastIndex = 0;
                const el = rows[i].querySelector('.trp-text');
                el.innerHTML = '';
                cue.text.split(re).forEach(function (part, k) {
                    if (k % 2) { const mk = document.createElement('mark'); mk.className = 'trp-kw'; mk.textContent = part; el.appendChild(mk); }
                    else el.appendChild(document.createTextNode(part));
                });
                rows[i].classList.add('trp-kw-row');
            });
        }
        document.addEventListener('click', function (e) {
            const opt = e.target.closest && e.target.closest('.option');
            if (!opt) return;
            const block = opt.closest('.question-block');
            if (block) setTimeout(function () { markKeywords(block); }, 80);
        });
        const kwCss = document.createElement('style');
        kwCss.textContent = '.nav-transcript mark.trp-kw{background:#fde68a;color:inherit;border-radius:3px;padding:0 2px;font-weight:700}body.dark-mode .nav-transcript mark.trp-kw{background:rgba(250,204,21,.28)}';
        document.head.appendChild(kwCss);

        setInterval(sync, 150);
    });
})();
