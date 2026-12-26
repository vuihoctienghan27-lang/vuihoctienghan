/* ==========================================================================
   EXAM.JS — Logic Game Đề Thi TOPIK II (70 phút) với SweetAlert2
   ========================================================================== */

document.addEventListener("DOMContentLoaded", function() {
    const walker1 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    const citeRegex = /\s*\+\]/gi;
    while (node = walker1.nextNode()) {
        if (citeRegex.test(node.nodeValue)) {
            node.nodeValue = node.nodeValue.replace(citeRegex, "");
        }
    }

    const walker2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    const garbageRegex = /\[?(cite|source)[:\s]*\d+\]?/gi;
    while (node = walker2.nextNode()) {
        if (garbageRegex.test(node.nodeValue)) {
            node.nodeValue = node.nodeValue.replace(garbageRegex, "");
        }
    }
    document.querySelectorAll('cite').forEach(el => el.remove());

    // Move speaker icon right next to question number
    document.querySelectorAll('.question-text').forEach(qText => {
        let qNum = qText.querySelector('.q-number');
        let spk = qText.querySelector('.speaker-icon');
        if (qNum && spk) {
            qNum.insertAdjacentElement('afterend', spk);
        }
    });
});

// Đề nghe có file dài hơn giờ chuẩn (40 / 60 phút): thêm giờ để nghe hết file rồi mới tự nộp.
// Thêm đề mới hoặc đổi video thì so lại độ dài video với giờ thi.
const LONG_LISTENING = {
    'i/37': 42, 'i/96': 41, 'i/102': 41,
    'ii/35': 62, 'ii/36': 62, 'ii/37': 63, 'ii/52': 61, 'ii/96': 61, 'ii/102': 61
};

// ===== KHỞI TẠO MÀN HÌNH CHỌN CHẾ ĐỘ DỰA THEO TOPIC THI =====
document.addEventListener("DOMContentLoaded", function() {
    if (document.getElementById('startScreen')) return; 
    
    const path = window.location.pathname;
    if (path.includes('mypage.html') || path.includes('forum.html') || path.endsWith('index.html') || path === '/' || path.endsWith('.com/')) return;
    if (path.includes('type_')) return; // Không hiển thị màn hình chọn chế độ cho trang luyện theo dạng câu
    // Chế độ xem lại lịch sử: không hiện khung chọn chế độ + examControls (vẫn chạy auth-check để gọi applyReview)
    const reviewMode = !!new URLSearchParams(window.location.search).get('review');

    let isTopikI = path.includes('/topik_i/');
    let isTopikII = path.includes('/topik_ii/');
    let isReading = path.includes('/reading/');
    let isListening = path.includes('/listening/');
    
    let examNumMatch = path.match(/topik(\d+)\.html/);
    let examNumber = examNumMatch ? examNumMatch[1] : 'XX';

    let levelStr = isTopikI ? "TOPIK I" : (isTopikII ? "TOPIK II" : "TOPIK");
    let skillStr = isListening ? "듣기" : "읽기";
    let titleStr = `${levelStr} ${skillStr}`;
    let subtitleStr = `제${examNumber}회 • Hệ thống ôn luyện đa nhiệm`;

    let timeLimit = 70;
    if (isTopikII && isReading) timeLimit = 70;
    else if (isTopikI && isReading) timeLimit = 60;
    else if (isTopikII && isListening) timeLimit = 60;
    else if (isTopikI && isListening) timeLimit = 40;
    if (isListening) timeLimit = LONG_LISTENING[(isTopikI ? 'i/' : 'ii/') + examNumber] || timeLimit;

    window.examTimeLimit = timeLimit;

    const startScreenHTML = `
    <div id="startScreen" style="display: flex; justify-content: center; align-items: flex-start; padding-top: 30px; padding-bottom: 30px; position: relative; z-index: 10;">
        <div class="modal-content" style="text-align: center; padding: 50px 30px; border: 1px solid rgba(255, 255, 255, 0.6); border-radius: 24px; box-shadow: 0 15px 35px rgba(0,0,0,0.05); max-width: 480px; width: 90%; background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);">
            <h2 style="color: #1a202c; font-size: 2.2em; font-weight: 800; margin-bottom: 8px; margin-top: 0; letter-spacing: -0.5px;">${titleStr}</h2>
            <p style="color: #718096; font-size: 1.1em; margin-bottom: 35px;">${subtitleStr}</p>
            
            <div id="startScreenContent" style="display: flex; flex-direction: column; gap: 15px; align-items: center;">
                <div id="authLoadingMsg" style="color:#94a3b8;font-size:1em;font-weight:600;padding:20px 0;">⏳ Đang kiểm tra...</div>
            </div>
        </div>
    </div>
    `;
    if (!reviewMode) {
        const container = document.querySelector('.container');
        if (container) {
            container.insertAdjacentHTML('beforebegin', startScreenHTML);
        } else {
            document.body.insertAdjacentHTML('afterbegin', startScreenHTML);
        }
    }

    // === AUTH GUARD: Chỉ cho phép làm bài khi đã đăng nhập ===
    function showExamModeButtons() {
        const content = document.getElementById('startScreenContent');
        if (!content) return;
        content.innerHTML = resumeButtonHtml() + `
            <button class="mode-btn practice" onclick="selectMode('practice')" style="background: #fff; color: #2d3748; border: 1px solid #e2e8f0; border-left: 4px solid #3182ce; padding: 20px; text-align: left; width: 100%; border-radius: 8px; display: flex; flex-direction: column; gap: 5px; cursor: pointer; transition: 0.2s;">
                <span style="font-size: 1.1em; font-weight: bold; color: #2b6cb0;">📖 Chế độ Luyện Tập</span>
                <span style="font-size: 0.85em; color: #718096; font-weight: normal;">Chữa ngay từng câu, xem giải thích chi tiết</span>
            </button>
            <button class="mode-btn exam" onclick="selectMode('exam')" style="background: #fff; color: #2d3748; border: 1px solid #e2e8f0; border-left: 4px solid #e53e3e; padding: 20px; text-align: left; width: 100%; border-radius: 8px; display: flex; flex-direction: column; gap: 5px; cursor: pointer; transition: 0.2s;">
                <span style="font-size: 1.1em; font-weight: bold; color: #c53030;">⏱️ Chế độ Thi Thử</span>
                <span style="font-size: 0.85em; color: #718096; font-weight: normal;">Đếm ngược ${timeLimit} phút, nộp bài mới chấm điểm</span>
            </button>
        `;
    }

    function showLoginRequired() {
        const content = document.getElementById('startScreenContent');
        if (!content) return;
        content.innerHTML = `
            <div style="text-align:center;padding:10px 0;">
                <div style="font-size:3em;margin-bottom:15px;">🔒</div>
                <div style="font-weight:800;font-size:1.15em;color:#1a202c;margin-bottom:8px;">Yêu cầu đăng nhập</div>
                <div style="color:#718096;font-size:0.95em;margin-bottom:25px;">Bạn cần đăng nhập để làm đề thi và lưu kết quả.</div>
                <button id="examLoginBtn" onclick="doExamGoogleLogin()" style="background:#fff;color:#1f2937;border:1.5px solid #e2e8f0;padding:13px 28px;border-radius:10px;font-weight:700;font-size:1em;cursor:pointer;transition:0.2s;display:inline-flex;align-items:center;gap:10px;box-shadow:0 2px 8px rgba(0,0,0,0.08);" onmouseover="this.style.boxShadow='0 4px 16px rgba(0,0,0,0.13)'" onmouseout="this.style.boxShadow='0 2px 8px rgba(0,0,0,0.08)'">
                    <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
                    Đăng nhập bằng Google
                </button>
            </div>
        `;
    }

    // Wait for Firebase auth to resolve
    const _authCheck = setInterval(() => {
        if (typeof firebase !== 'undefined' && firebase.auth) {
            clearInterval(_authCheck);
            firebase.auth().onAuthStateChanged(user => {
                if (user) {
                    // Deep-link xem lại lịch sử làm đề: topikXX.html?review=<attemptId>
                    const reviewId = new URLSearchParams(window.location.search).get('review');
                    if (reviewId) {
                        // Không hiện màn hình chọn chế độ — vào thẳng trạng thái xem lại
                        const ss = document.getElementById('startScreen');
                        if (ss) ss.style.display = 'none';
                        setTimeout(() => { applyReview(reviewId); }, 300);
                    } else {
                        showExamModeButtons();
                    }
                } else {
                    // Xem lại lịch sử bắt buộc đăng nhập — chưa đăng nhập thì về trang chủ
                    if (new URLSearchParams(window.location.search).get('review')) {
                        window.location.href = '/index.html';
                    } else {
                        showLoginRequired();
                    }
                }
            });
        }
    }, 100);

    // Fallback: nếu sau 3s vẫn chưa có firebase, show login button
    setTimeout(() => {
        const msg = document.getElementById('authLoadingMsg');
        if (msg) showLoginRequired();
    }, 3000);


    // Tự động tạo examControls (timer + nút nộp bài) nếu chưa tồn tại trong HTML
    if (!reviewMode && !document.getElementById('examControls')) {
        const timerStr = (timeLimit < 10 ? '0' + timeLimit : timeLimit) + ':00';
        const examControlsHTML = `
        <div id="examControls">
            <div id="timerDisplay" class="timer-display">${timerStr}</div>
            <span id="examProgress" class="exam-progress"></span>
            <button class="btn-submit" onclick="submitExam()">📝 NỘP BÀI</button>
        </div>`;
        document.body.insertAdjacentHTML('afterbegin', examControlsHTML);
    }
});

// ===== TỰ ĐỘNG TẠO BẢNG ĐIỂM (MODAL KẾT QUẢ) VÀO CUỐI TRANG =====
// Gọn trong 1 màn hình (không cuộn trang): kích thước co theo chiều cao thiết bị
const ER_CSS = `
#examResultModal.er-ov { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; padding: 12px; box-sizing: border-box;
    background: rgba(15,23,42,.62); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); z-index: 100000; font-family: 'Pretendard','Inter',sans-serif; }
#examResultModal .er-box { position: relative; width: 100%; max-width: 560px; max-height: calc(100vh - 24px); max-height: calc(100dvh - 24px);
    display: flex; flex-direction: column; background: #fff; border-radius: 22px; box-shadow: 0 25px 60px -12px rgba(15,23,42,.45); overflow: hidden; box-sizing: border-box; animation: erIn .25s ease; }
@keyframes erIn { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
#examResultModal .er-x { position: absolute; top: 10px; right: 10px; width: 34px; height: 34px; border: 0; border-radius: 10px; background: rgba(255,255,255,.85); color: #64748b; font-size: 22px; line-height: 1; cursor: pointer; z-index: 2; }
#examResultModal .er-x:hover { background: #fff1f2; color: #e11d48; }
#examResultModal .er-top { flex-shrink: 0; display: flex; align-items: center; gap: clamp(12px, 3vh, 22px); padding: clamp(14px, 3vh, 24px) 22px clamp(12px, 2.4vh, 18px);
    background: linear-gradient(135deg, #eff6ff 0%, #f5f3ff 100%); border-bottom: 1px solid #e5e7eb; }
#examResultModal .er-ring { --p: 0; --c: #2563eb; position: relative; flex-shrink: 0; width: clamp(72px, min(17vh, 24vw), 124px); height: clamp(72px, min(17vh, 24vw), 124px); border-radius: 50%;
    background: conic-gradient(var(--c) calc(var(--p) * 1%), #e2e8f0 0); display: flex; align-items: center; justify-content: center; }
#examResultModal .er-ring::before { content: ''; position: absolute; inset: clamp(7px, 1.3vh, 10px); border-radius: 50%; background: #fff; }
#examResultModal .er-ring-in { position: relative; display: flex; flex-direction: column; align-items: center; line-height: 1; }
#examResultModal .er-score { font-size: clamp(1.7em, 5vh, 2.5em); font-weight: 900; color: #1f2937; font-variant-numeric: tabular-nums; }
#examResultModal .er-score-sub { font-size: .8em; color: #94a3b8; font-weight: 700; margin-top: 3px; }
#examResultModal .er-good { --c: #059669; } #examResultModal .er-mid { --c: #d97706; } #examResultModal .er-low { --c: #e11d48; }
#examResultModal .er-info { min-width: 0; flex: 1; text-align: left; }
#examResultModal .er-eyebrow { display: inline-block; font-size: .72em; font-weight: 800; letter-spacing: .5px; text-transform: uppercase; color: #2563eb; background: #dbeafe; border-radius: 999px; padding: 3px 10px; }
#examResultModal .er-title { margin: 6px 0 2px; font-size: clamp(1.05em, 2.6vh, 1.3em); font-weight: 800; color: #1f2937; line-height: 1.3; }
#examResultModal .er-msg { font-size: .86em; color: #6b7280; font-weight: 500; }
#examResultModal .er-pills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: clamp(8px, 1.6vh, 12px); }
#examResultModal .er-pill { display: inline-flex; align-items: center; gap: 5px; border-radius: 999px; padding: 4px 10px; font-size: .8em; font-weight: 700; background: #fff; border: 1px solid #e5e7eb; color: #4b5563; }
#examResultModal .er-pill b { font-weight: 900; font-variant-numeric: tabular-nums; }
#examResultModal .er-dot { width: 8px; height: 8px; border-radius: 50%; }
#examResultModal .er-pill.ok b { color: #059669; } #examResultModal .er-pill.ok .er-dot { background: #10b981; }
#examResultModal .er-pill.bad b { color: #e11d48; } #examResultModal .er-pill.bad .er-dot { background: #f43f5e; }
#examResultModal .er-pill.skip b { color: #64748b; } #examResultModal .er-pill.skip .er-dot { background: #cbd5e1; }
#examResultModal .er-mid-sec { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; padding: clamp(10px, 2vh, 16px) 22px 0; }
#examResultModal .er-sec-h { flex-shrink: 0; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: .84em; font-weight: 800; color: #1f2937; }
#examResultModal .er-sec-h span { font-weight: 600; color: #94a3b8; font-size: .9em; }
#examResultModal #questionStatusGrid { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: clamp(3px, .8vh, 6px); margin: 0; min-height: 0; overflow-y: auto; padding: 2px; }
#examResultModal .q-status-item { height: clamp(22px, 4.4vh, 32px); display: flex; align-items: center; justify-content: center; padding: 0; border-radius: 8px;
    font-size: clamp(.68em, 1.6vh, .84em); font-weight: 800; cursor: pointer; transition: transform .12s; font-variant-numeric: tabular-nums; border: 1px solid transparent; }
#examResultModal .q-status-item:hover { transform: translateY(-1px); }
#examResultModal .q-status-item.q-correct { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
#examResultModal .q-status-item.q-wrong { background: #fff1f2; color: #be123c; border-color: #fecdd3; }
#examResultModal .q-status-item.q-skipped { background: #f8fafc; color: #94a3b8; border-color: #e2e8f0; }
#examResultModal .er-note { color: #94a3b8; font-size: .86em; padding: 10px; grid-column: 1 / -1; text-align: center; }
#examResultModal .er-foot { flex-shrink: 0; padding: clamp(10px, 2vh, 16px) 22px clamp(14px, 2.4vh, 20px); }
#examResultModal .er-btn { width: 100%; border: 0; border-radius: 12px; padding: clamp(10px, 1.8vh, 13px); font: inherit; font-weight: 800; font-size: .98em; color: #fff; cursor: pointer;
    background: linear-gradient(135deg, #3b82f6, #2563eb); box-shadow: 0 8px 18px -6px rgba(37,99,235,.55); transition: .2s; }
#examResultModal .er-btn:hover { transform: translateY(-1px); }
#examResultModal .er-hint { text-align: center; font-size: .74em; color: #94a3b8; margin-top: 6px; }
body.dark-mode #examResultModal .er-box { background: #1e293b; }
body.dark-mode #examResultModal .er-top { background: linear-gradient(135deg, #172554, #2e1065); border-color: #334155; }
body.dark-mode #examResultModal .er-ring::before { background: #1e293b; }
body.dark-mode #examResultModal .er-score, body.dark-mode #examResultModal .er-title, body.dark-mode #examResultModal .er-sec-h { color: #f1f5f9; }
body.dark-mode #examResultModal .er-pill { background: #0f172a; border-color: #334155; color: #cbd5e1; }
body.dark-mode #examResultModal .q-status-item.q-skipped { background: #0f172a; border-color: #334155; }
@media (max-width: 480px) {
    #examResultModal .er-top { padding-left: 16px; padding-right: 48px; }
    #examResultModal .er-mid-sec, #examResultModal .er-foot { padding-left: 14px; padding-right: 14px; }
    #examResultModal .er-msg { display: none; }
}
@media (max-height: 520px) {
    #examResultModal .er-msg, #examResultModal .er-hint, #examResultModal .er-eyebrow, #examResultModal .er-sec-h span { display: none; }
    #examResultModal .er-box { max-width: 640px; }
    #examResultModal .er-top { padding-top: 10px; padding-bottom: 10px; }
    #examResultModal .er-ring { width: 62px; height: 62px; }
    #examResultModal .er-ring::before { inset: 6px; }
    #examResultModal .er-score { font-size: 1.45em; }
    #examResultModal .er-score-sub { display: none; }
    #examResultModal .er-title { margin: 0 0 2px; font-size: 1em; }
    #examResultModal .er-pills { margin-top: 4px; }
    #examResultModal .er-mid-sec { padding-top: 8px; }
    #examResultModal .er-sec-h { margin-bottom: 5px; }
    #examResultModal .q-status-item { height: 21px; font-size: .68em; border-radius: 6px; }
    #examResultModal .er-foot { padding-top: 8px; padding-bottom: 10px; }
    #examResultModal .er-btn { padding: 8px; }
}
`;

document.addEventListener("DOMContentLoaded", function() {
    if (!document.getElementById('er-css')) {
        const st = document.createElement('style');
        st.id = 'er-css';
        st.textContent = ER_CSS;
        document.head.appendChild(st);
    }
    if (!document.getElementById('examResultModal')) {
        const resultModalHTML = `
        <div id="examResultModal" class="er-ov" role="dialog" aria-modal="true" aria-labelledby="resultTitleText">
            <div class="er-box">
                <button type="button" class="er-x" aria-label="Đóng" onclick="closeResultAndReview()">×</button>
                <div class="er-top">
                    <div class="er-ring" id="erRing"><div class="er-ring-in"><span class="er-score" id="finalScoreText">0</span><span class="er-score-sub">/100</span></div></div>
                    <div class="er-info">
                        <span class="er-eyebrow" id="erEyebrow">Kết quả bài làm</span>
                        <h2 class="er-title" id="resultTitleText">Bạn đã hoàn thành bài thi</h2>
                        <div class="er-msg" id="erMsg"></div>
                        <div class="er-pills">
                            <span class="er-pill ok"><i class="er-dot"></i>Đúng <b><span id="correctCountText">0</span>/<span id="totalCountText">0</span></b></span>
                            <span class="er-pill bad"><i class="er-dot"></i>Sai <b id="erWrong">0</b></span>
                            <span class="er-pill skip"><i class="er-dot"></i>Bỏ qua <b id="erSkip">0</b></span>
                        </div>
                    </div>
                </div>
                <div class="er-mid-sec">
                    <div class="er-sec-h">Bảng câu hỏi<span>Bấm vào số câu để xem lại</span></div>
                    <div id="questionStatusGrid"></div>
                </div>
                <div class="er-foot">
                    <button type="button" class="er-btn" onclick="closeResultAndReview()">Xem đáp án chi tiết</button>
                </div>
            </div>
        </div>
        `;
        document.body.insertAdjacentHTML('beforeend', resultModalHTML);
        // Bấm vào ô câu hỏi → đóng bảng điểm và cuộn tới câu đó
        document.getElementById('examResultModal').addEventListener('click', function (e) {
            if (e.target === this) { closeResultAndReview(); return; }
            const cell = e.target.closest('.q-status-item');
            if (!cell) return;
            const num = cell.textContent.trim();
            const target = Array.from(document.querySelectorAll('.question-block')).find(bl => {
                const q = bl.querySelector('.q-number');
                return q && q.innerText.replace('.', '').trim() === num;
            });
            this.style.display = 'none';
            // Bảng 'Câu hỏi' (navigator) đè lên nội dung khi màn hình hẹp → đóng lại để thấy câu vừa chọn
            if (window.innerWidth < 1160 && typeof window._navClose === 'function') window._navClose();
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }
});

// Điền phần tổng kết (vòng điểm, số câu sai/bỏ qua, lời nhắn) — dùng chung cho nộp bài & xem lại
function finalizeResultModal(score, opts) {
    opts = opts || {};
    const grid = document.getElementById('questionStatusGrid');
    const n = cls => grid ? grid.querySelectorAll('.q-status-item.' + cls).length : 0;
    const total = Number(opts.total) || 0, correct = Number(opts.correct) || 0;
    const hasGrid = grid && grid.querySelector('.q-status-item');
    const wrong = hasGrid ? n('q-wrong') : Math.max(0, (Number(opts.answered) || 0) - correct);
    const skip = hasGrid ? n('q-skipped') : Math.max(0, total - (Number(opts.answered) || total));
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('erWrong', wrong); set('erSkip', skip);
    set('erEyebrow', opts.review ? 'Xem lại bài làm' : 'Kết quả bài làm');
    const title = score >= 80 ? 'Xuất sắc! 🎉' : score >= 60 ? 'Làm tốt lắm!' : score >= 40 ? 'Cố gắng thêm chút nữa nhé' : 'Đừng nản, ôn lại câu sai nhé';
    set('resultTitleText', opts.titleOverride || title);
    set('erMsg', opts.review && opts.when ? 'Nộp bài lúc ' + opts.when : (wrong ? 'Xem lại ' + wrong + ' câu sai để không mắc lại lần sau.' : 'Bạn không sai câu nào!'));
    const ring = document.getElementById('erRing') || document.querySelector('.score-circle');
    if (!ring) return;
    ring.classList.remove('er-good', 'er-mid', 'er-low');
    ring.classList.add(score >= 70 ? 'er-good' : score >= 50 ? 'er-mid' : 'er-low');
    const prop = ring.id === 'erRing' ? '--p' : '--progress';
    const fmt = v => prop === '--p' ? String(v) : v + '%';
    if (opts.animate && score > 0) {
        let p = 0;
        ring.style.setProperty(prop, fmt(0));
        const iv = setInterval(() => { p = Math.min(score, p + 2); ring.style.setProperty(prop, fmt(p)); if (p >= score) clearInterval(iv); }, 15);
    } else {
        ring.style.setProperty(prop, fmt(Math.max(0, Math.min(100, score))));
    }
}

let isExamMode = false, isExamSubmitted = false, timeLeft = 70 * 60, examTimer = null;
let globalExamSeconds = 0, globalExamInterval = null;
let practiceSeconds = 0; // thời gian làm ở chế độ luyện tập (không có đồng hồ đếm ngược), chỉ tính khi đang mở trang
let _savedVocabPref = null;
let examDeadline = 0; // mốc hết giờ thật, để đồng hồ không chậm khi tắt màn hình / chuyển tab

// ===== LƯU NHÁP BÀI ĐANG LÀM (trên máy của người học) =====
// Lỡ tải lại trang hoặc thoát giữa chừng thì màn hình bắt đầu có nút "Làm tiếp". Nộp / lưu kết quả xong thì xoá.
// { mode, answers: { <id câu>: [các đáp án đã bấm] }, left: số giây còn lại, spent: số giây đã luyện tập, audio: giây đang nghe, uid, at }
const DRAFT_KEY = /\/topik\d+(\.html)?$/.test(window.location.pathname) ? 'examDraft:' + window.location.pathname.replace(/\.html$/, '') : null;
const DRAFT_DAYS = 14;
let _draftMode = null, _draftAudio = 0;

const examBlocks = () => Array.from(document.querySelectorAll('.question-block')).filter(b => b.querySelector('.options'));
const pickedIn = (block) => Array.from(block.querySelectorAll('.option')).reduce((list, opt, i) =>
    /(^| )(selected|correct|wrong)( |$)/.test(opt.className) ? list.concat(i) : list, []);
const draftUid = () => { try { return firebase.auth().currentUser.uid; } catch (e) { return null; } };

function saveDraft() {
    if (!DRAFT_KEY || !_draftMode || isExamSubmitted) return;
    const answers = {};
    examBlocks().forEach((block, i) => { const picked = pickedIn(block); if (picked.length) answers[block.id || i] = picked; });
    if (!Object.keys(answers).length) return; // chưa làm câu nào thì giữ bản nháp cũ
    try { _draftAudio = window.ytPlayer.getCurrentTime() || _draftAudio; } catch (e) { /* trang đọc, hoặc player chưa sẵn sàng */ }
    try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ mode: _draftMode, answers, left: timeLeft, spent: practiceSeconds, audio: Math.floor(_draftAudio), uid: draftUid(), at: Date.now() }));
    } catch (e) { /* bộ nhớ đầy hoặc bị chặn */ }
}

function readDraft() {
    try {
        const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
        return d && d.uid === draftUid() && Date.now() - d.at < DRAFT_DAYS * 864e5 && Object.keys(d.answers).length ? d : null;
    } catch (e) { return null; }
}

function clearDraft() {
    _draftMode = null;
    try { if (DRAFT_KEY) localStorage.removeItem(DRAFT_KEY); } catch (e) { /* bỏ qua */ }
}

function resumeButtonHtml() {
    const d = readDraft();
    if (!d) return '';
    const done = `${Object.keys(d.answers).length}/${examBlocks().length}`;
    const info = d.mode === 'exam' ? `Thi thử, đã làm ${done} câu, còn ${formatClock(d.left)}` : `Luyện tập, đã làm ${done} câu`;
    return `<button class="mode-resume" onclick="resumeDraft()"><b>Làm tiếp bài đang dở</b><span>${info}</span></button>
        <div class="mode-resume-note">Hoặc làm lại từ đầu:</div>`;
}

window.resumeDraft = () => { const d = readDraft(); if (d) window.selectMode(d.mode, d); };

function restoreAnswers(draft) {
    examBlocks().forEach((block, i) => {
        const opts = block.querySelectorAll('.option');
        (draft.answers[block.id || i] || []).forEach(k => {
            const opt = opts[k];
            if (!opt) return;
            if (draft.mode === 'exam') { opt.classList.add('selected'); return; }
            opt.classList.add(opt.dataset.isCorrect === 'true' || (opt.getAttribute('onclick') || '').includes('true') ? 'correct' : 'wrong');
            const actArea = block.querySelector('.action-area');
            if (actArea) actArea.style.display = 'block';
        });
    });
}

const unansweredNumbers = () => examBlocks().filter(b => !pickedIn(b).length).map((b, i) => {
    const q = b.querySelector('.q-number');
    return q ? q.innerText.replace('.', '').trim() : String(i + 1);
});

function updateExamProgress() {
    const el = document.getElementById('examProgress');
    if (!el) return;
    const total = examBlocks().length;
    el.textContent = `${total - unansweredNumbers().length}/${total} câu`;
}

window.addEventListener('pagehide', saveDraft);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveDraft();
    else if (examTimer && !isExamSubmitted) tickExamTimer(); // vừa mở lại máy: cập nhật đồng hồ ngay
});

// ===== ĐĂNG NHẬP GOOGLE TỪ TRANG ĐỀ THI =====
window.doExamGoogleLogin = function() {
    const btn = document.getElementById('examLoginBtn');
    if (btn) { btn.disabled = true; btn.style.opacity = '0.6'; btn.innerHTML = '⏳ Đang đăng nhập...'; }
    if (typeof firebase === 'undefined' || !firebase.auth) {
        alert('Firebase chưa tải xong. Vui lòng thử lại sau vài giây.');
        if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
        return;
    }
    const provider = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(provider)
        .then((res) => {
            // Lưu tên hiển thị (chỉ khi còn trống) để bảng xếp hạng không hiện "Học viên #…"
            const u = res && res.user;
            if (u && u.displayName) {
                const ref = firebase.firestore().collection('users').doc(u.uid);
                ref.get().then(d => { if (!d.exists || !d.data().fullName) ref.set({ fullName: String(u.displayName).slice(0, 60) }, { merge: true }); }).catch(() => {});
            }
            // onAuthStateChanged sẽ tự động gọi showExamModeButtons()
        })
        .catch(err => {
            console.error('Google login error:', err);
            if (btn) {
                btn.disabled = false;
                btn.style.opacity = '1';
                btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg> Đăng nhập bằng Google';
            }
            if (err.code !== 'auth/popup-closed-by-user') {
                alert('Đăng nhập thất bại. Vui lòng thử lại.');
            }
        });
};

window.selectMode = (mode, draft) => {
    _draftMode = mode;
    _draftAudio = draft ? draft.audio || 0 : 0;
    practiceSeconds = (draft && draft.spent) || 0;
    if (draft) restoreAnswers(draft);
    updateExamProgress();
    document.body.classList.add('exam-bar-on');
    document.body.classList.add('app-started');
    const startScreen = document.getElementById('startScreen');
    if (startScreen) startScreen.style.display = 'none';
    window.learningActive = true;

    if (mode === 'exam') {
        isExamMode = true;
        window.isExamModeActive = true;
        // Giữ nguyên lockAudioForExam đã chạy: player bị khóa, speaker icons bị khóa
        const ec = document.getElementById('examControls');
        if (ec) {
            ec.style.display = 'flex';
            const timerEl = document.getElementById('timerDisplay');
            if (timerEl) timerEl.style.display = '';
            const submitBtn = ec.querySelector('.btn-submit');
            if (submitBtn) { submitBtn.innerHTML = '📝 NỘP BÀI'; submitBtn.setAttribute('onclick', 'submitExam()'); }
        }

        // Chế độ THI THỬ nghe: phát TOÀN BỘ file audio từ đầu, không dùng timestamp
        if (window.location.pathname.includes('/listening/') && typeof window.startExamFullAudio === 'function') {
            setTimeout(() => window.startExamFullAudio(_draftAudio), 1500);
        }
        // Hiện navigator trong chế độ thi (nút danh sách câu hỏi + mở sẵn trên desktop)
        if (typeof window.showPracticeNavigator === 'function') {
            window.showPracticeNavigator();
        }
        
        // Khóa công tắc từ vựng trong chế độ thi
        _savedVocabPref = localStorage.getItem('vocabEnabled');
        const vocabBtn = document.getElementById('globalVocabBtn');
        if (vocabBtn) {
            vocabBtn.disabled = true;
            vocabBtn.style.opacity = '0.45';
            vocabBtn.style.cursor = 'not-allowed';
            vocabBtn.title = 'Tắt từ vựng trong chế độ thi';
        }
        document.body.classList.add('vocab-disabled');
        // Legacy fallback cho trang cũ dùng checkbox
        const tog = document.getElementById('globalVocabToggle');
        if (tog) { tog.checked = false; tog.disabled = true; tog.parentElement.style.opacity = '0.5'; tog.parentElement.style.pointerEvents = 'none'; if (typeof window.toggleGlobalVocab === 'function') window.toggleGlobalVocab(); }
        startTimer(draft && draft.left);
    } else {
        isExamMode = false;
        window.isExamModeActive = false; // Publish globally

        // Hiện nút LƯU KẾT QUẢ (ẩn đồng hồ đếm ngược)
        const ec = document.getElementById('examControls');
        if (ec) {
            ec.style.display = 'flex';
            const timerEl = document.getElementById('timerDisplay');
            if (timerEl) timerEl.style.display = 'none';
            const submitBtn = ec.querySelector('.btn-submit');
            if (submitBtn) { submitBtn.innerHTML = '💾 LƯU KẾT QUẢ'; submitBtn.setAttribute('onclick', 'submitPractice()'); }
        }

        // Mở khóa toàn bộ audio controls cho chế độ luyện tập
        if (typeof window.unlockAudioAfterExam === 'function') {
            window.unlockAudioAfterExam();
        }
        // Chế độ LUYỆN TẬP: bắt đầu phát file audio tổng
        if (typeof window.startPracticeAudio === 'function') {
            window.startPracticeAudio(_draftAudio);
        }
        // Hiện navigator
        if (typeof window.showPracticeNavigator === 'function') {
            window.showPracticeNavigator();
        }
    }

    if (!globalExamInterval) {
        globalExamInterval = setInterval(() => {
            globalExamSeconds++;
            if (!document.hidden && !isExamSubmitted) practiceSeconds++;
            if (globalExamSeconds >= 60) {
                globalExamSeconds = 0;
                saveExamTime();
            }
        }, 1000);
    }
};

function saveExamTime() {
    if (typeof firebase === 'undefined' || !firebase.auth().currentUser) return;

    // Thời gian học (totalStudyMinutes / dailyStudyData) do activity-tracker.js đếm
    // (chạy song song trên mọi trang đề thi) — không cộng lại ở đây để tránh đếm x2.

    let sessionMins = parseInt(sessionStorage.getItem('studySessionMins') || '0');
    sessionMins++;
    sessionStorage.setItem('studySessionMins', sessionMins);

    let updates = {};

    if (sessionMins === 60) {
        updates.bonusEXP = firebase.firestore.FieldValue.increment(10);
        updates.bonusEXPAt = firebase.firestore.FieldValue.serverTimestamp(); // firestore.rules yêu cầu
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: "Tuyệt vời!",
                text: "🎉 Chúc mừng! Bạn đã giải đề liên tục 1 giờ và nhận được 10 EXP!",
                icon: "success",
                confirmButtonColor: "#2563eb",
                confirmButtonText: "Đóng"
            });
        }
    }
    if (Object.keys(updates).length > 0) {
        writeBonusWithRetry(updates);
    }
}

// Rules giới hạn 1 lần cộng EXP / 20 giây; nếu trùng lúc với bonus giờ học của activity-tracker
// thì lần ghi bị từ chối → thử lại một lần sau 25 giây.
function writeBonusWithRetry(updates) {
    const ref = firebase.firestore().collection("users").doc(firebase.auth().currentUser.uid);
    ref.set(updates, { merge: true }).catch(() => {
        setTimeout(() => {
            updates.bonusEXPAt = firebase.firestore.FieldValue.serverTimestamp();
            ref.set(updates, { merge: true }).catch(e => console.warn('[Exam] Không cộng được EXP:', e));
        }, 25000);
    });
}

// =========================================================================
// SỔ CÂU SAI — users/{uid}/mistakes/{id}
// Câu sai: lưu đề + đoạn văn dùng chung + lựa chọn + lời giải để ôn lại ở mistakes.html.
// Câu đúng mà đã có trong sổ: cộng chuỗi đúng; đúng 2 lần liên tiếp → "đã thuộc".
// =========================================================================
function examPageInfo() {
    const path = window.location.pathname;
    let skill = 'reading';
    if (path.includes('/listening/')) skill = 'listening';
    else if (path.includes('/writing/')) skill = 'writing';
    const level = path.includes('/topik_i/') ? 'topik_i' : 'topik_ii';
    const numMatch = path.match(/topik(\d+)\.html/);
    const examId = `${skill}/${level}/topik${numMatch ? numMatch[1] : 'XX'}`;
    const headerEl = document.querySelector('.header');
    return {
        skill, level, examId,
        examKey: examId.replace(/[^a-zA-Z0-9_]/g, '_'),
        examName: headerEl ? headerEl.innerText.trim().slice(0, 200) : examId,
        url: path.replace(/^\/public\//, '/')
    };
}

// Sao chép HTML an toàn để lưu: bỏ script/nút/sự kiện, gỡ thẻ tra từ, ảnh dùng đường dẫn tuyệt đối
function cleanHtmlForMistake(el, maxLen) {
    if (!el) return '';
    const c = el.cloneNode(true);
    c.querySelectorAll('script, iframe, button, .btn-explain, .review-link, .speaker-icon, .q-number, audio, video').forEach(n => n.remove());
    c.querySelectorAll('.vocab-word').forEach(n => n.replaceWith(document.createTextNode(n.textContent)));
    c.querySelectorAll('*').forEach(n => {
        Array.from(n.attributes).forEach(a => {
            const name = a.name.toLowerCase();
            if (name.startsWith('on') || (['href', 'src'].includes(name) && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
        });
        if (n.tagName === 'IMG' && n.getAttribute('src')) n.setAttribute('src', n.src);
    });
    let html = c.innerHTML.replace(/\s{2,}/g, ' ').trim();
    if (html.length > maxLen) html = html.slice(0, maxLen);
    return html;
}

// Đoạn văn dùng chung (vd. [19~20]) nằm trước nhóm câu hỏi
function findSharedText(block) {
    let p = block.previousElementSibling;
    while (p) {
        if (p.classList.contains('shared-text')) return p;
        if (p.classList.contains('instruction')) return null;
        if (!p.classList.contains('question-block')) { p = p.previousElementSibling; continue; }
        p = p.previousElementSibling;
    }
    return null;
}

function recordExamMistakes(items) {
    if (!items || !items.length || typeof firebase === 'undefined' || !firebase.auth().currentUser) return;
    const uid = firebase.auth().currentUser.uid;
    const db = firebase.firestore();
    const info = examPageInfo();
    const col = db.collection('users').doc(uid).collection('mistakes');
    const FV = firebase.firestore.FieldValue;

    col.where('refId', '==', info.examId).get().then(snap => {
        const existing = {};
        snap.forEach(d => { existing[d.id] = d.data(); });
        const batch = db.batch();
        let writes = 0;

        items.forEach(it => {
            const id = ('ex_' + info.examKey + '_q' + it.q).replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 150);
            const ref = col.doc(id);
            const old = existing[id];
            if (it.correct) {
                // Làm đúng câu từng sai → tính vào chuỗi đúng
                if (old && !old.mastered) {
                    const streak = (old.streak || 0) + 1;
                    const upd = { streak: streak, lastReviewAt: FV.serverTimestamp() };
                    if (streak >= 2) { upd.mastered = true; upd.masteredAt = FV.serverTimestamp(); }
                    batch.update(ref, upd); writes++;
                }
                return;
            }
            const block = it.block;
            const opts = Array.from(block.querySelectorAll('.options .option')).map(o => o.innerText.trim().slice(0, 500));
            const data = {
                source: 'exam', skill: info.skill, level: info.level,
                refId: info.examId, refName: info.examName, url: info.url + '#' + (block.id || ''),
                qNum: String(it.q), type: 'mc',
                sharedHtml: cleanHtmlForMistake(findSharedText(block), 20000),
                questionHtml: cleanHtmlForMistake(block.querySelector('.question-text'), 8000),
                options: opts,
                correctIndex: it.correctIndex, userIndex: it.userIndex,
                explanationHtml: cleanHtmlForMistake(block.querySelector('.explanation-content'), 20000),
                wrongCount: FV.increment(1), streak: 0, mastered: false,
                lastWrongAt: FV.serverTimestamp()
            };
            if (!old) data.createdAt = FV.serverTimestamp();
            else if (old.mastered) data.masteredAt = FV.delete(); // sai lại câu đã thuộc → đưa về "cần ôn"
            batch.set(ref, data, { merge: true }); writes++;
        });
        if (writes) return batch.commit();
    }).catch(e => console.warn('[Mistakes] Không lưu được Sổ câu sai:', e && e.message));
}

function saveExamResult(score, correctCount, answeredCount, totalQuestions, answeredQuestions, correctQuestions, answers) {
    if (typeof firebase === 'undefined' || !firebase.auth().currentUser) {
        console.warn('[Exam] Không lưu kết quả: chưa đăng nhập hoặc Firebase chưa sẵn sàng.');
        return;
    }
    const uid = firebase.auth().currentUser.uid;
    const db = firebase.firestore();
    const userRef = db.collection('users').doc(uid);

    const path = window.location.pathname;
    let skill = 'reading';
    if (path.includes('/listening/')) skill = 'listening';
    else if (path.includes('/writing/')) skill = 'writing';

    let level = 'topik_ii';
    if (path.includes('/topik_i/')) level = 'topik_i';

    const numMatch = path.match(/topik(\d+)\.html/);
    const examId = `${skill}/${level}/topik${numMatch ? numMatch[1] : 'XX'}`;
    // Key an toàn cho field path (bỏ / và .)
    const examKey = examId.replace(/[^a-zA-Z0-9_]/g, '_');

    const headerEl = document.querySelector('.header');
    const examName = headerEl ? headerEl.innerText.trim() : examId;

    const totalSecs = window.examTimeLimit ? window.examTimeLimit * 60 : 0;
    const durationSeconds = isExamMode ? Math.max(0, totalSecs - timeLeft) : practiceSeconds;

    const attemptData = {
        examId: examId,
        examName: examName,
        skill: skill,
        level: level,
        mode: isExamMode ? 'exam' : 'practice',
        score: score,
        correctCount: correctCount,
        answeredCount: answeredCount,
        totalQuestions: totalQuestions,
        durationSeconds: durationSeconds,
        answered: answeredQuestions || [],
        correct: correctQuestions || [],
        answers: answers || [],
        submittedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    const pAttempt = userRef.collection('examAttempts').add(attemptData);

    // Gộp theo đề: mỗi đề chỉ tính 1 lần, mỗi câu đã làm chỉ tính 1 lần (union, không cộng lũy tiến)
    const pStats = userRef.set({}, { merge: true }).then(() =>
        userRef.get().then(snap => {
            const d = snap.data() || {};
            const exams = (d.stats && d.stats.exams) || {};
            const cur = exams[examKey] || {};

            const answeredSet = new Set([...(cur.answered || []), ...(answeredQuestions || [])]);
            const correctSet = new Set([...(cur.correct || []), ...(correctQuestions || [])]);
            const best = Math.max(cur.best || 0, score);

            return userRef.update({
                [`stats.exams.${examKey}.id`]: examId,
                [`stats.exams.${examKey}.name`]: examName,
                [`stats.exams.${examKey}.answered`]: Array.from(answeredSet),
                [`stats.exams.${examKey}.correct`]: Array.from(correctSet),
                [`stats.exams.${examKey}.best`]: best
            });
        })
    );

    Promise.allSettled([pAttempt, pStats]).then(results => {
        const errors = results.filter(r => r.status === 'rejected').map(r => r.reason);
        if (errors.length) {
            console.error('[Exam] Lỗi lưu kết quả:', errors);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'error',
                    title: 'Chưa lưu được kết quả',
                    text: 'Lỗi: ' + (errors[0]?.message || errors[0]?.code || 'không rõ') + '. Kiểm tra Firestore rules và đăng nhập.',
                    confirmButtonColor: '#2563eb'
                });
            }
        } else {
            console.log('[Exam] Đã lưu kết quả thành công.', attemptData);
        }
    });
}

// secondsLeft: thời gian còn lại khi làm tiếp bài đang dở
function startTimer(secondsLeft) {
    if (examTimer) clearInterval(examTimer);
    let initialMins = window.examTimeLimit ? window.examTimeLimit : 70;
    timeLeft = secondsLeft > 0 ? secondsLeft : initialMins * 60;
    examDeadline = Date.now() + timeLeft * 1000;
    updateTimerDisplay();
    examTimer = setInterval(tickExamTimer, 1000);
}

function tickExamTimer() {
    timeLeft = Math.max(0, Math.ceil((examDeadline - Date.now()) / 1000));
    updateTimerDisplay();
    if (timeLeft <= 0) {
        clearInterval(examTimer);
        processSubmitExam();
    } else if (timeLeft % 10 === 0) {
        saveDraft(); // phòng khi trình duyệt bị tắt ngang
    }
}

function updateTimerDisplay() {
    const el = document.getElementById('timerDisplay');
    if (el) el.innerText = formatClock(timeLeft);
}

function formatClock(seconds) {
    const m = Math.floor(seconds / 60), s = seconds % 60;
    return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
}

window.lastScrollPositionBeforeExplain = window.lastScrollPositionBeforeExplain || 0;

// Bản chỉ-xem của câu hỏi (kèm yêu cầu "※ [..]" và đoạn văn dùng chung của nhóm)
function questionPreviewHtml(block) {
    const parts = [];
    for (let el = block.previousElementSibling; el; el = el.previousElementSibling) {
        if (el.matches('.question-block')) continue;
        parts.unshift(el);
        if (el.matches('.instruction')) break;
    }
    parts.push(block);

    const box = document.createElement('div');
    parts.forEach(el => box.appendChild(el.cloneNode(true)));
    box.querySelectorAll('.action-area, script').forEach(el => el.remove());
    box.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    // Giữ nút loa để nghe lại; các thao tác khác (chọn đáp án) bị gỡ
    box.querySelectorAll('[onclick]:not(.speaker-icon)').forEach(el => el.removeAttribute('onclick'));
    // Không để bộ chấm điểm / audio tính bản sao là một câu hỏi nữa
    box.querySelectorAll('.question-block').forEach(el => el.classList.remove('question-block'));
    return box.innerHTML;
}

function injectExplainStyles() {
    if (document.getElementById('explain-tabs-style')) return;
    const style = document.createElement('style');
    style.id = 'explain-tabs-style';
    style.textContent = `
        .explain-popup .explain-tabs { display: flex; gap: 6px; margin-bottom: 8px; border-bottom: 2px solid var(--border-color); }
        .explain-popup .explain-tab { flex: 1; border: 0; background: none; padding: 5px 8px; cursor: pointer; font: 800 .85rem 'Pretendard','Inter',sans-serif; color: #64748b; border-bottom: 3px solid transparent; margin-bottom: -2px; }
        .explain-popup .explain-tab.active { color: #2563eb; border-bottom-color: #2563eb; }
        .explain-popup .explain-pane { text-align: left; line-height: 1.7; height: 76vh; max-height: calc(100vh - 120px); overflow-y: auto; padding-right: 4px; }
        .explain-popup .explain-pane[hidden] { display: none; }
        .explain-popup .explain-pane img { max-width: 100%; height: auto; }
        .explain-popup .explain-pane[data-pane="question"] .option { cursor: default; pointer-events: none; }
        .explain-popup .ans-pairs { display: flex; flex-direction: column; gap: 8px; margin: 6px 0 14px; }
        .explain-popup .ans-row { padding: 9px 12px; border-radius: 10px; background: rgba(148,163,184,.12); border-left: 3px solid transparent; }
        .explain-popup .ans-row.ans-correct { background: rgba(34,197,94,.12); border-left-color: #22c55e; }
        .explain-popup .ans-row.ans-chosen-bad { background: rgba(244,63,94,.12); border-left-color: #f43f5e; }
        .explain-popup .ans-ko { font-weight: 600; line-height: 1.55; }
        .explain-popup .ans-num { margin-right: 6px; font-weight: 800; color: #2563eb; }
        .explain-popup .ans-vi { margin-top: 2px; padding-left: 22px; font-size: .84em; line-height: 1.5; color: #64748b; }
        body.dark-mode .explain-popup .ans-vi { color: #94a3b8; }
        .explain-popup .ans-tag { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: 999px; font-size: .72em; font-weight: 800; vertical-align: middle; }
        .explain-popup .ans-tag-ok { background: #22c55e; color: #fff; }
        .explain-popup .ans-tag-me { background: #2563eb; color: #fff; }
        .explain-popup .ans-chosen-bad .ans-tag-me { background: #f43f5e; }
        .explain-popup .ans-verdict { font-weight: 700; padding: 6px 2px; }
        .explain-popup .ans-verdict.ok { color: #16a34a; }
        .explain-popup .ans-verdict.bad { color: #dc2626; }
        .explain-popup .trans-pairs { display: flex; flex-direction: column; gap: 8px; font-style: normal; }
        .explain-popup .trans-pairs .tp-row { padding: 8px 12px; border-radius: 10px; background: rgba(148,163,184,.12); border-left: 3px solid #93c5fd; }
        .explain-popup .trans-pairs .tp-ko { font-size: 1.02em; line-height: 1.6; font-weight: 500; font-style: normal; }
        .explain-popup .trans-pairs .tp-vi { margin-top: 3px; font-size: .84em; line-height: 1.5; color: #64748b; font-style: normal; }
        body.dark-mode .explain-popup .trans-pairs .tp-row { background: rgba(148,163,184,.1); border-left-color: #60a5fa; }
        body.dark-mode .explain-popup .trans-pairs .tp-vi { color: #94a3b8; }
        .explain-popup.swal2-popup { padding: 8px 14px 12px; }
        .explain-popup .swal2-title { font-size: 1rem; font-weight: 800; padding: 2px 36px 4px; margin: 0; line-height: 1.3; }
        .explain-popup .swal2-close { top: 2px; right: 4px; width: 32px; height: 32px; font-size: 1.6rem; }
        .explain-popup .swal2-html-container { margin: 4px 0 0; padding: 0; }
        .explain-popup .tp-playbtn { border: 0; background: rgba(37,99,235,.12); color: #2563eb; width: 22px; height: 22px; padding: 0; margin-right: 6px; border-radius: 50%; font-size: .62rem; line-height: 22px; text-align: center; cursor: pointer; vertical-align: middle; }
        .explain-popup .tp-playbtn:hover { background: #2563eb; color: #fff; }
        .explain-popup .tp-play.tp-playing { background: rgba(37,99,235,.16); outline: 1px solid rgba(37,99,235,.45); }
        @media (max-width: 600px) { .explain-popup .swal2-title { font-size: .95rem; padding-left: 36px; padding-right: 36px; } }
    `;
    document.head.appendChild(style);
}

// ĐÁP ÁN trong hộp giải thích: tiếng Hàn ở trên – bản dịch tiếng Việt nhỏ hơn ở dưới,
// đánh dấu đáp án đúng và đáp án người học đã chọn.
const CIRCLED = '①②③④';
function buildAnswerPairsHtml(block, content) {
    if (!block) return null;
    const opts = Array.from(block.querySelectorAll('.options > .option'));
    if (opts.length < 2) return null;
    const ko = opts.map(o => {
        const c = o.cloneNode(true);
        c.querySelectorAll('.num').forEach(n => n.remove());
        return (c.textContent || '').replace(/\s+/g, ' ').trim();
    });
    if (ko.some(t => !t)) return null; // đáp án là hình ảnh → giữ nguyên bản cũ
    const correctIdx = opts.findIndex(o => /checkAnswer\([^)]*true\s*\)/.test(o.getAttribute('onclick') || ''));
    let chosenIdx = opts.findIndex(o => o.classList.contains('selected'));
    if (chosenIdx < 0) chosenIdx = opts.findIndex(o => o.classList.contains('wrong'));
    if (chosenIdx < 0 && !isExamSubmitted) chosenIdx = opts.findIndex(o => o.classList.contains('correct'));

    const root = document.createElement('div');
    root.innerHTML = content.innerHTML;
    // Lấy bản dịch từng đáp án từ phần cũ rồi gỡ phần đó khỏi hộp
    let vi = [], anchor = null;
    const optTrans = root.querySelector('.opt-trans');
    if (optTrans) {
        vi = Array.from(optTrans.querySelectorAll('li')).map(li => li.textContent.replace(/^\s*[①②③④]\s*/, '').replace(/\s+/g, ' ').trim());
        anchor = optTrans;
        const prev = optTrans.previousElementSibling;
        if (prev && prev.classList.contains('trans-title')) prev.textContent = explainLabels().ansPairs;
    } else {
        for (const p of root.querySelectorAll('p')) {
            const parts = p.innerHTML.replace(/<span style="display:none;"><\/span>/g, '').split(/<br\s*\/?>/i);
            const idx = parts.map(t => { const x = document.createElement('div'); x.innerHTML = t; return x.textContent.trim(); });
            if (idx.filter(t => CIRCLED.includes(t.charAt(0))).length >= 3) {
                const keep = [];
                parts.forEach((t, i) => {
                    if (CIRCLED.includes(idx[i].charAt(0))) vi.push(idx[i].replace(/^[①②③④]\s*/, '').replace(/\s+/g, ' '));
                    else if (idx[i]) keep.push(t);
                });
                p.innerHTML = keep.join('<br>');
                anchor = p;
                break;
            }
        }
    }
    if (vi.length !== ko.length) return null;
    const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const rows = ko.map((k, i) => {
        const cls = ['ans-row'];
        if (i === correctIdx) cls.push('ans-correct');
        if (i === chosenIdx) cls.push(i === correctIdx ? 'ans-chosen-ok' : 'ans-chosen-bad');
        const tag = '';
        return `<div class="${cls.join(' ')}"><div class="ans-ko"><span class="ans-num">${CIRCLED[i]}</span>${esc(k)}${tag}</div><div class="ans-vi">${esc(vi[i])}</div></div>`;
    }).join('');
    let verdict = '';
    if (chosenIdx >= 0 && correctIdx >= 0) verdict = chosenIdx === correctIdx
        ? `<div class="ans-verdict ok">${explainLabels().okSel(CIRCLED[chosenIdx])}</div>`
        : `<div class="ans-verdict bad">${explainLabels().badSel(CIRCLED[chosenIdx], CIRCLED[correctIdx])}</div>`;
    else if (!isExamSubmitted || chosenIdx < 0) verdict = `<div class="ans-verdict">${explainLabels().noSel}</div>`;
    const box = document.createElement('div');
    box.className = 'ans-pairs';
    box.innerHTML = verdict + rows;
    if (anchor && anchor.parentNode) {
        if (anchor === optTrans || !anchor.textContent.trim()) anchor.replaceWith(box);
        else anchor.after(box);
    } else root.prepend(box);
    return root.innerHTML;
}

// ĐỀ BÀI (đề đọc): tiếng Hàn ở trên – bản dịch tiếng Việt từng câu ở dưới, giống "Kịch bản & Dịch nghĩa" của phần nghe.
// Đọc đoạn văn / câu hỏi gốc trong trang, tách câu rồi ghép với các câu của bản dịch cũ (.trans-content).
const INLINE_TAGS = /^(span|b|strong|i|em|u|a|mark|small|sub|sup|font|ruby|rt|rp)$/i;
function flattenToLines(root) {
    const lines = [];
    let cur = '';
    const flush = () => { if (cur.replace(/<[^>]+>|&nbsp;|\s/g, '')) lines.push(cur.trim()); cur = ''; };
    const walk = node => {
        node.childNodes.forEach(n => {
            if (n.nodeType === 3) { cur += n.nodeValue.replace(/\[cite[^\]]*\]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\s+/g, ' '); return; }
            if (n.nodeType !== 1) return;
            const tag = n.tagName;
            if (tag === 'BR') { flush(); return; }
            if (/^(SCRIPT|STYLE|CITE|BUTTON)$/.test(tag)) return;
            if (INLINE_TAGS.test(tag)) {
                const c = n.cloneNode(true);
                c.removeAttribute('id'); c.removeAttribute('onclick');
                cur += c.outerHTML.replace(/\s+/g, ' ');
                return;
            }
            flush(); walk(n); flush();
        });
    };
    walk(root);
    flush();
    return lines;
}
// Cắt một dòng HTML thành các câu: ngắt sau . ? ! … (kèm ngoặc đóng) khi không nằm trong thẻ inline hay dấu ngoặc kép / số thập phân.
function splitLineSentences(html) {
    const out = [], n = html.length;
    let start = 0, depth = 0, quote = 0, i = 0;
    const closeQ = c => { if (c === '"' || c === "'") quote = quote ? 0 : 1; else if (/[”’」』›]/.test(c)) quote = Math.max(0, quote - 1); };
    while (i < n) {
        const ch = html[i];
        if (ch === '<') {
            const e = html.indexOf('>', i); if (e < 0) break;
            const tag = html.slice(i, e + 1);
            depth = Math.max(0, depth + (tag[1] === '/' ? -1 : /\/>$/.test(tag) ? 0 : 1));
            i = e + 1; continue;
        }
        if (ch === '&') { const e = html.indexOf(';', i); if (e > 0 && e - i <= 6) { i = e + 1; continue; } }
        if (/[“‘「『‹]/.test(ch)) quote++;
        else if (ch === '"' || ch === "'") quote = quote ? 0 : 1;
        else if (/[”’」』›]/.test(ch)) quote = Math.max(0, quote - 1);
        else if (/[.?!…]/.test(ch) && !depth) {
            let j = i + 1;
            while (j < n && /[.?!…]/.test(html[j])) j++;
            if (/\d/.test(html[i - 1] || '') && /\d/.test(html[j] || '')) { i = j; continue; }
            let k = j;
            while (k < n && /["”’'」』)›]/.test(html[k])) k++;
            const closed = k > j;
            if (quote > 0 && !closed) { i = j; continue; }
            if (k >= n || /^\s|^</.test(html.slice(k))) {
                for (let q = j; q < k; q++) closeQ(html[q]);
                const s = html.slice(start, k).trim(); if (s) out.push(s);
                start = i = k; continue;
            }
            i = j; continue;
        }
        i++;
    }
    const s = html.slice(start).trim(); if (s) out.push(s);
    return out;
}
function sentencesOf(el) {
    const res = [];
    flattenToLines(el).forEach(line => splitLineSentences(line).forEach(s => {
        const t = s.replace(/<[^>]+>/g, '').trim();
        if (t && !/^(\d+\.|\(\s*\d+\s*점\s*\))$/.test(t)) res.push(s); // bỏ số câu "31." và nhãn điểm "(2점)"
    }));
    return res;
}
const hasKo = h => /[가-힣]/.test(h.replace(/<[^>]+>/g, ''));

function pairQuestionText(block, html) {
    if (!block || block.querySelector('.speaker-icon')) return html;
    const root = document.createElement('div');
    root.innerHTML = html;
    if (root.querySelector('.trans-pairs')) return html;
    // Nguồn tiếng Hàn: đoạn dùng chung của nhóm (trước câu) + đoạn trong câu + dòng câu hỏi
    const shared = [];
    for (let el = block.previousElementSibling; el; el = el.previousElementSibling) {
        if (el.matches('.question-block')) continue;
        if (el.matches('.shared-text')) shared.unshift(el);
        if (el.matches('.instruction')) break;
    }
    block.querySelectorAll(':scope > .shared-text').forEach(el => shared.push(el));
    const qt = block.querySelector(':scope > .question-text');
    const qDiv = qt && (() => {
        const c = qt.cloneNode(true);
        c.querySelectorAll('.q-number, .speaker-icon, .q-score').forEach(n => n.remove());
        return c;
    })();
    // Các khối "đề" khác trong câu (khung <보기>, tin nhắn, thông báo…) không nằm trong .question-text / .options
    const stim = Array.from(block.children).filter(el => !el.matches('.question-text, .options, .action-area, .shared-text, script, style'));
    const cl = els => { const d = document.createElement('div'); els.forEach(el => d.appendChild(el.cloneNode(true))); return d; };
    const sources = [];
    if (shared.length) sources.push(cl(shared));
    stim.forEach(el => sources.push(cl([el])));
    if (stim.length > 1) sources.push(cl(stim));
    if (shared.length && stim.length) sources.push(cl([...shared, ...stim]));
    if (qDiv) sources.push(qDiv);

    let done = 0;
    root.querySelectorAll('.trans-box > .trans-content').forEach(tc => {
        const box = tc.parentElement;
        const title = tc && tc.previousElementSibling && tc.previousElementSibling.classList.contains('trans-title') ? tc.previousElementSibling : null;
        if (!title) return;
        if (!/^\s*📖/.test(title.textContent) || /hình ảnh|Bản đồ|Bảng|Poster|Băng rôn/.test(title.textContent)) return;
        const viSents = sentencesOf(tc).map(s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim());
        if (!viSents.length) return;
        // chọn nguồn có số câu khớp bản dịch; "câu hỏi" ưu tiên dòng câu hỏi
        const order = /câu hỏi/.test(title.textContent) ? [...sources].reverse() : sources;
        let pick = null, kos = null;
        for (const src of order) {
            if (src.querySelector('img, table, svg, canvas')) continue;
            const s = sentencesOf(src);
            if (!s.length || !s.every(hasKo) && s.filter(hasKo).length < s.length) { if (!s.some(hasKo)) continue; }
            if (s.length === viSents.length) { pick = src; kos = s; break; }
        }
        let rows;
        if (pick) {
            rows = kos.map((k, i) => `<div class="tp-row"><div class="tp-ko">${k}</div><div class="tp-vi">${viSents[i].replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</div></div>`);
        } else {
            // số câu lệch → vẫn cho xem đề bài ở trên, bản dịch nguyên đoạn ở dưới
            if (/câu trong|Bogi|보기/.test(title.textContent)) return; // khung <보기>: không đoán nguồn
            const cand = order.filter(s => !s.querySelector('img, table, svg, canvas') && s.textContent.replace(/\s/g, '').length > 3 && hasKo(s.innerHTML));
            const src = cand.sort((a, b) => Math.abs(sentencesOf(a).length - viSents.length) - Math.abs(sentencesOf(b).length - viSents.length))[0];
            if (!src) return;
            rows = [`<div class="tp-row"><div class="tp-ko">${flattenToLines(src).join('<br>')}</div><div class="tp-vi">${tc.innerHTML}</div></div>`];
            box.dataset.pairFallback = '1';
            window._pairDiag = (window._pairDiag || []).concat([{ id: block.id, ko: order.map(o => sentencesOf(o).length), vi: viSents.length }]);
        }
        const wrap = document.createElement('div');
        wrap.className = 'trans-content';
        wrap.innerHTML = `<div class="trans-pairs">${rows.join('')}</div>`;
        tc.replaceWith(wrap);
        title.textContent = explainLabels().qPairs;
        done++;
    });
    return done ? root.innerHTML : html;
}
window._pairQuestionText = pairQuestionText;
window._sentencesOf = sentencesOf;

// Bấm vào một câu trong "Kịch bản & Dịch nghĩa" để nghe đúng đoạn audio của câu đó.
function bindLinePlayback(popup, block) {
    const data = window.TRANSCRIPT_DATA;
    const oc = block?.querySelector('.speaker-icon')?.getAttribute('onclick') || '';
    const m = oc.match(/playQuestionAudio\(\s*([\d.]+)\s*,\s*([\d.]+)/);
    if (!Array.isArray(data) || !m || typeof window.playQuestionAudio !== 'function') return;
    const s0 = parseFloat(m[1]) - 40, e0 = parseFloat(m[2]) + 1;
    const norm = t => String(t || '').replace(/^\s*(?:👨|👩|🎙️)\s*(?:Nam|Nữ)?\s*:?\s*/u, '').replace(/^\s*Câu\s*\d+\.\s*/, '').replace(/[\s.,!?"'“”‘’…~\-]/g, '').toLowerCase();
    const cues = data.filter(c => c.start >= s0 && c.start <= e0).map(c => ({ c, v: norm(c.vi) }));
    popup.querySelectorAll('.tp-row:not(.tp-multi), .tp-sub').forEach(row => {
        const vi = norm(row.querySelector('.tp-vi')?.textContent);
        if (!vi) return;
        for (let i = 0; i < cues.length; i++) {
            let acc = '', j = i;
            while (j < cues.length && acc.length < vi.length && vi.startsWith(acc + cues[j].v)) acc += cues[j++].v;
            if (acc === vi && j > i) {
                row.dataset.start = cues[i].c.start;
                row.dataset.end = cues[j - 1].c.end;
                row.classList.add('tp-play');
                const ko = row.querySelector('.tp-ko');
                if (ko) {
                    const b = document.createElement('button');
                    b.type = 'button'; b.className = 'tp-playbtn'; b.title = 'Nghe câu này'; b.setAttribute('aria-label', 'Nghe câu này'); b.textContent = '▶';
                    ko.prepend(b);
                }
                return;
            }
        }
    });
    popup.addEventListener('click', e => {
        const btn = e.target.closest('.tp-playbtn');
        const row = btn && btn.closest('.tp-play');
        if (!row) return;
        popup.querySelectorAll('.tp-playing').forEach(r => r.classList.remove('tp-playing'));
        row.classList.add('tp-playing');
        window.playQuestionAudio(parseFloat(row.dataset.start), parseFloat(row.dataset.end) + 0.3, block);
    });
}

// Nhãn popup giải thích theo ngôn ngữ (explain-i18n.js đặt <html data-explain-lang> cho tài khoản được chỉ định)
const EXPLAIN_LABELS = {
    vi: { title: n => `📖 Giải thích câu ${n}`, titleAny: '📖 Giải thích chi tiết', tabQ: 'Đề bài', tabE: 'Giải thích', ansPairs: '📝 Đáp án & dịch nghĩa:', qPairs: '📖 Đề bài & dịch nghĩa:',
        okSel: c => `✅ Bạn đã chọn ${c} – chính xác.`, badSel: (c, k) => `❌ Bạn đã chọn ${c} – đáp án đúng là ${k}.`, noSel: 'Bạn chưa chọn đáp án cho câu này.' },
    id: { title: n => `📖 Pembahasan soal ${n}`, titleAny: '📖 Pembahasan lengkap', tabQ: 'Soal', tabE: 'Pembahasan', ansPairs: '📝 Pilihan jawaban & terjemahan:', qPairs: '📖 Soal & terjemahan:',
        okSel: c => `✅ Anda memilih ${c} – benar.`, badSel: (c, k) => `❌ Anda memilih ${c} – jawaban yang benar adalah ${k}.`, noSel: 'Anda belum memilih jawaban untuk soal ini.' }
};
function explainLabels() { return EXPLAIN_LABELS[document.documentElement.dataset.explainLang] || EXPLAIN_LABELS.vi; }

window.toggleExplain = (btn) => {
    const content = btn.nextElementSibling;
    if (!content) return;
    if (typeof Swal === 'undefined') {
        content.style.display = (content.style.display === 'block') ? 'none' : 'block';
        return;
    }
    const block = btn.closest('.question-block');
    const num = block?.querySelector('.q-number')?.textContent.replace(/\D/g, '');
    let explainInner = content.innerHTML;
    try { explainInner = buildAnswerPairsHtml(block, content) || explainInner; } catch (e) { console.warn('[AnswerPairs]', e); }
    try { explainInner = pairQuestionText(block, explainInner); } catch (e) { console.warn('[QuestionPairs]', e); }
    const explain = `<div class="explain-popup-body explain-pane" data-pane="explain">${explainInner}</div>`;
    const tabs = block ? `<div class="explain-tabs">
            <button type="button" class="explain-tab" data-tab="question">${explainLabels().tabQ}</button>
            <button type="button" class="explain-tab active" data-tab="explain">${explainLabels().tabE}</button>
        </div>` : '';
    const question = block
        ? `<div class="explain-pane" data-pane="question" hidden>${questionPreviewHtml(block)}</div>` : '';
    injectExplainStyles();
    Swal.fire({
        title: num ? explainLabels().title(num) : explainLabels().titleAny,
        html: tabs + explain + question,
        didOpen: (popup) => {
            try { bindLinePlayback(popup, block); } catch (e) { console.warn('[LinePlay]', e); }
            popup.querySelector('.explain-tabs')?.addEventListener('click', (e) => {
                const tab = e.target.closest('.explain-tab');
                if (!tab) return;
                popup.querySelectorAll('.explain-tab').forEach(t => t.classList.toggle('active', t === tab));
                popup.querySelectorAll('.explain-pane').forEach(pane => { pane.hidden = pane.dataset.pane !== tab.dataset.tab; });
            });
        },
        width: 'min(920px, 95vw)',
        showConfirmButton: false,
        showCloseButton: true,
        returnFocus: false, // đóng popup không kéo trang về nút "Xem giải thích"
        background: 'var(--bg-card)',
        color: 'var(--primary-text)',
        customClass: { popup: 'explain-popup' }
    });
};

document.addEventListener('click', function(e) {
    // Không đóng nếu click vào nút mở giải thích
    if (e.target.closest('.btn-explain')) return;
    // Không đóng nếu click vào từ vựng / review link
    if (e.target.closest('.vocab-word') || e.target.closest('.review-link')) return;
    // Không đóng nếu click BÊN TRONG panel giải thích (trừ nút đóng)
    if (e.target.closest('.explanation-content') && !e.target.closest('.btn-close-explain-injected')) return;

    const isCloseBtn = e.target.closest('.btn-close-explain-injected');

    const openExplains = document.querySelectorAll('.explanation-content[style*="display: block"]');
    if (openExplains.length > 0) {
        openExplains.forEach(el => el.style.display = 'none');
        // Chỉ scroll về vị trí cũ khi bấm nút X
        if (isCloseBtn) {
            window.scrollTo({ top: window.lastScrollPositionBeforeExplain, behavior: 'instant' });
        }
    }
});


window.toggleGlobalVocab = () => {
    const tog = document.getElementById('globalVocabToggle');
    if (tog) {
        // Legacy checkbox mode
        if (tog.checked) {
            document.body.classList.remove('vocab-disabled');
        } else {
            document.body.classList.add('vocab-disabled');
        }
    } else {
        // Icon button mode - simple toggle
        document.body.classList.toggle('vocab-disabled');
    }
    localStorage.setItem('vocabEnabled', !document.body.classList.contains('vocab-disabled'));
};

// ===== HÀM TÍNH ĐIỂM THEO LOẠI CÂU HỎI TOPIK =====
// TOPIK I Nghe: 4 điểm cho các câu này, còn lại 3 điểm
const TOPIK_I_LISTENING_4PT = [1, 2, 15, 16, 20, 23, 24, 26, 28, 30];
// TOPIK I Đọc: 3 điểm cho các câu này, còn lại 2 điểm (theo điểm in trên đề, tổng = 100)
const TOPIK_I_READING_3PT = [37, 38, 40, 41, 42, 43, 45, 46, 47, 51, 54, 56, 57, 60, 64, 66, 67, 68, 69, 70];

function getQuestionScore(qText, block) {
    // Nếu câu có nhãn điểm hiển thị (q-score) → ưu tiên theo nhãn
    if (block) {
        const scoreEl = block.querySelector('.q-score');
        if (scoreEl) {
            const m = scoreEl.textContent.match(/(\d+)/);
            if (m) return parseInt(m[1]);
        }
    }

    const num = parseInt(String(qText).replace(/\D/g, ''));
    if (isNaN(num)) return 2;

    const path = window.location.pathname;
    const isTopikI = path.includes('/topik_i/');

    // TOPIK I Nghe: 4 điểm (danh sách), còn lại 3 điểm
    if (isTopikI && path.includes('/listening/')) {
        return TOPIK_I_LISTENING_4PT.includes(num) ? 4 : 3;
    }
    // TOPIK I Đọc: 3 điểm (danh sách), còn lại 2 điểm
    if (isTopikI && path.includes('/reading/')) {
        return TOPIK_I_READING_3PT.includes(num) ? 3 : 2;
    }
    // Mặc định cho TOPIK II và các loại khác: 2 điểm
    return 2;
}

window.checkAnswer = (el, isCorrect_Original) => {
    if (isExamSubmitted) return;
    const opts = el.parentElement.querySelectorAll('.option');
    if (isExamMode) {
        opts.forEach(opt => opt.classList.remove('selected'));
        el.classList.add('selected');
    } else {
        if (Array.from(opts).some(opt => opt.classList.contains('correct')) || el.classList.contains('wrong')) return;
        
        // LUÔN HIỆN CHỖ XEM GIẢI THÍCH KHI ĐÃ CHỌN ĐÁP ÁN
        const actArea = el.closest('.question-block')?.querySelector('.action-area');
        if (actArea) actArea.style.display = 'block';

        if (el.dataset.isCorrect === 'true' || isCorrect_Original) {
            el.classList.add('correct');
        } else {
            el.classList.add('wrong');
        }
    }
    saveDraft();
    updateExamProgress();
    // Thông báo cho hệ thống audio khi đáp án được chọn (phát câu tiếp theo nếu đang chờ)
    const qBlock = el.closest('.question-block');
    if (qBlock && typeof onAnswerSelected === 'function') {
        onAnswerSelected(qBlock);
    }
};

// Đáp án là thẻ div: cho phép chọn bằng Tab + Enter / Space
function makeOptionsFocusable() {
    document.querySelectorAll('.option:not([tabindex])').forEach(opt => { opt.tabIndex = 0; opt.setAttribute('role', 'button'); });
}
document.addEventListener('DOMContentLoaded', makeOptionsFocusable);
document.addEventListener('typeQuestionsLoaded', makeOptionsFocusable);
document.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.classList || !e.target.classList.contains('option')) return;
    e.preventDefault();
    e.stopPropagation(); // trang nghe: Space còn là phím phát / dừng
    e.target.click();
}, true);

window.submitExam = () => {
    if (isExamSubmitted) return;
    const blank = unansweredNumbers();
    const blankText = blank.length ? `Bạn còn ${blank.length} câu chưa làm: ${blank.slice(0, 10).join(', ')}${blank.length > 10 ? '…' : '.'} ` : '';

    if (timeLeft > 0) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: "Xác nhận nộp bài?",
                text: blankText + "Bạn vẫn còn thời gian. Đáp án không thể thay đổi sau khi nộp!",
                icon: "warning",
                showCancelButton: true,
                confirmButtonColor: "#2563eb",
                cancelButtonColor: "#ef4444",
                confirmButtonText: "Nộp bài",
                cancelButtonText: "Hủy"
            }).then((result) => {
                if (result.isConfirmed) {
                    processSubmitExam();
                }
            });
        } else {
            if (confirm(blankText + 'Bạn có chắc muốn nộp bài không?')) processSubmitExam();
        }
    } else {
        processSubmitExam();
    }
};

window.submitPractice = () => {
    if (isExamSubmitted) return;
    if (typeof Swal !== 'undefined') {
        Swal.fire({
            title: "Lưu kết quả luyện tập?",
            text: "Số câu đã làm và điểm của bạn sẽ được ghi nhận.",
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#2563eb",
            cancelButtonColor: "#ef4444",
            confirmButtonText: "Lưu kết quả",
            cancelButtonText: "Hủy"
        }).then((result) => {
            if (result.isConfirmed) processSubmitExam();
        });
    } else {
        if (confirm('Lưu kết quả luyện tập?')) processSubmitExam();
    }
};

function processSubmitExam() {
    // Chống nộp bài 2 lần (bấm nút + đồng hồ hết giờ cùng lúc, double-click...)
    if (isExamSubmitted) return;
    clearInterval(examTimer);
    isExamSubmitted = true;
    window.learningActive = false;
    clearDraft();
    document.body.classList.remove('exam-bar-on');

    const ec = document.getElementById('examControls');
    if (ec) ec.style.display = 'none';

    let correctCount = 0, totalScore = 0, answeredCount = 0, gridHTML = '';
    const answeredQuestions = [];
    const correctQuestions = [];
    const answerDetails = [];
    const mistakeInfo = [];
    const blocks = document.querySelectorAll('.question-block');

    blocks.forEach((block, index) => {
        const optCont = block.querySelector('.options');
        if (!optCont) return;
        const selOpt = optCont.querySelector('.option.selected');
        const corOpt = optCont.querySelector('[data-is-correct="true"]') || optCont.querySelector('[onclick*="true"]');
        // CHỤP LẠI đáp án người dùng ĐÃ CHỌN ngay tại đây (trước khi thêm class hiển thị .correct/.wrong
        // cho đáp án đúng — tránh nhầm câu chưa làm thành câu đã chọn)
        const userChoice = selOpt || optCont.querySelector('.option.correct') || optCont.querySelector('.option.wrong');
        let isCor = false;

        const qNum = block.querySelector('.q-number');
        const qText = qNum ? qNum.innerText.replace('.', '').trim() : (index + 1);
        const questionPoints = getQuestionScore(qText, block);

        if (selOpt) {
            answeredCount++;
            answeredQuestions.push(String(qText));
            if (selOpt.dataset.isCorrect === 'true' || (selOpt.getAttribute('onclick') || '').includes('true')) {
                selOpt.classList.add('correct');
                correctCount++;
                correctQuestions.push(String(qText));
                totalScore += questionPoints; // 2 hoặc 3 điểm tùy câu
                isCor = true;
            } else {
                selOpt.classList.add('wrong');
                if (corOpt) corOpt.classList.add('correct');
            }
        } else if (!isExamMode) {
            // Practice mode: đáp án đã tick được đánh .correct / .wrong ngay khi chọn
            const practiceCorrect = optCont.querySelector('.option.correct');
            const practiceWrong = optCont.querySelector('.option.wrong');
            if (practiceCorrect || practiceWrong) {
                answeredCount++;
                answeredQuestions.push(String(qText));
                if (practiceCorrect) {
                    correctCount++;
                    correctQuestions.push(String(qText));
                    totalScore += questionPoints;
                    isCor = true;
                } else if (corOpt) {
                    corOpt.classList.add('correct');
                }
            }
            // Câu CHƯA LÀM: giữ nguyên, không lộ đáp án đúng
        } else if (corOpt) {
            corOpt.classList.add('correct');
        }

        // Lưu chi tiết đáp án người dùng đã chọn — CHỈ cho câu thực sự đã trả lời
        if (userChoice && answeredQuestions.includes(String(qText))) {
            const allOpts = Array.from(optCont.querySelectorAll('.option'));
            const answerIndex = allOpts.indexOf(userChoice);
            answerDetails.push({ q: String(qText), answerIndex: answerIndex, correct: isCor });
            // Ghi nhận cho Sổ câu sai (mistakes.html)
            mistakeInfo.push({ block: block, q: String(qText), correct: isCor, userIndex: answerIndex,
                correctIndex: corOpt ? allOpts.indexOf(corOpt) : -1 });
        }

        const actArea = block.querySelector('.action-area');
        if (actArea && (isExamMode || answeredQuestions.includes(String(qText)))) actArea.style.display = 'block';

        // Xanh = đúng, đỏ = sai, xám = chưa làm
        const stateCls = isCor ? 'q-correct' : (answeredQuestions.includes(String(qText)) ? 'q-wrong' : 'q-skipped');
        gridHTML += `<div class="q-status-item ${stateCls}">${qText}</div>`;
    });

    const score = totalScore;
    // Không lưu lịch sử nếu chưa trả lời câu nào (tránh auto-submit khi hết giờ tạo dữ liệu rác)
    if (answeredCount > 0) {
        saveExamResult(score, correctCount, answeredCount, blocks.length, answeredQuestions, correctQuestions, answerDetails);
        try { recordExamMistakes(mistakeInfo); } catch (e) { console.warn('[Mistakes]', e); }
    }
    const ccEl = document.getElementById('correctCountText');
    const tcEl = document.getElementById('totalCountText');
    const fsEl = document.getElementById('finalScoreText');
    const qsEl = document.getElementById('questionStatusGrid');
    if (ccEl) ccEl.innerText = correctCount;
    if (tcEl) tcEl.innerText = blocks.length;
    if (fsEl) fsEl.innerText = score;
    if (qsEl) qsEl.innerHTML = gridHTML;

    finalizeResultModal(score, { animate: true, total: blocks.length, correct: correctCount, answered: answeredCount });

    const rm = document.getElementById('examResultModal');
    if (rm) rm.style.display = 'flex';
    if (score >= 60 && typeof confetti === 'function') {
        confetti({ particleCount: 200, spread: 100, zIndex: 999999 });
    }

    // Mở khóa công tắc từ vựng
    const vocabBtn = document.getElementById('globalVocabBtn');
    if (vocabBtn) {
        vocabBtn.disabled = false;
        vocabBtn.style.opacity = '1';
        vocabBtn.style.cursor = 'pointer';
        vocabBtn.title = 'Bật/Tắt tra từ điển';
    }
    // Restore user vocab preference
    if (_savedVocabPref === 'false') {
        document.body.classList.add('vocab-disabled');
    } else {
        document.body.classList.remove('vocab-disabled');
    }
    const tg = document.getElementById('globalVocabToggle');
    if (tg) { tg.disabled = false; tg.parentElement.style.opacity = '1'; tg.parentElement.style.pointerEvents = 'auto'; tg.checked = true; if (typeof window.toggleGlobalVocab === 'function') window.toggleGlobalVocab(); }

    // Mở khóa navigator sau khi nộp bài — hiện với kết quả đúng/sai
    setTimeout(() => {
        if (typeof window.showExamNavigator === 'function') {
            window.showExamNavigator();
        }
    }, 600);

    // MỞ KHÓA AUDIO sau khi nộp bài — cho phép nghe lại từng câu bình thường
    if (typeof window.unlockAudioAfterExam === 'function') {
        window.unlockAudioAfterExam();
    }
}

// ===== XEM LẠI LỊCH SỬ LÀM ĐỀ (trạng thái như vừa nộp bài) =====
window.applyReview = async function (attemptId) {
    if (typeof firebase === 'undefined' || !firebase.auth().currentUser) return;
    const uid = firebase.auth().currentUser.uid;
    const db = firebase.firestore();

    // Ẩn màn hình chọn chế độ NGAY (không chờ tải dữ liệu) để không bị lóe
    const startScreen = document.getElementById('startScreen');
    if (startScreen) startScreen.style.display = 'none';
    document.body.classList.add('app-started');
    isExamSubmitted = true;
    window.learningActive = false;
    const ec = document.getElementById('examControls');
    if (ec) ec.style.display = 'none';

    const docSnap = await db.collection('users').doc(uid).collection('examAttempts').doc(attemptId).get();
    if (!docSnap.exists) {
        if (typeof Swal !== 'undefined') Swal.fire({ icon: 'error', title: 'Không tìm thấy', text: 'Không tìm thấy lịch sử làm đề này.', confirmButtonColor: '#2563eb' });
        return;
    }
    const a = docSnap.data();

    const correctSet = new Set((a.correct || []).map(String));
    const answersMap = {};
    (a.answers || []).forEach(x => { answersMap[String(x.q)] = x; });
    // Bài làm cũ (trước khi có tính năng) không lưu chi tiết từng câu
    // Có chi tiết khi lưu được danh sách câu đã làm / đáp án (kể cả trường hợp sai hết, correct = [])
    const answeredSet = new Set((a.answered || []).map(String));
    const hasDetail = answeredSet.size > 0 || (Array.isArray(a.answers) && a.answers.length > 0) || (Array.isArray(a.correct) && a.correct.length > 0);

    let gridHTML = '';
    document.querySelectorAll('.question-block').forEach(block => {
        const optCont = block.querySelector('.options');
        const qNum = block.querySelector('.q-number');
        const qText = qNum ? qNum.innerText.replace('.', '').trim() : '';
        const opts = optCont ? Array.from(optCont.querySelectorAll('.option')) : [];
        const corOpt = opts.find(o => o.dataset.isCorrect === 'true' || (o.getAttribute('onclick') || '').includes('true'));
        const isCor = hasDetail && correctSet.has(qText);

        const ans = answersMap[qText];
        if (ans && opts[ans.answerIndex]) {
            // Đã trả lời → hiện đúng/sai + đáp án + giải thích
            if (ans.correct) {
                opts[ans.answerIndex].classList.add('correct', 'selected');
            } else {
                opts[ans.answerIndex].classList.add('wrong', 'selected');
                if (corOpt) corOpt.classList.add('correct');
            }
            const actArea = block.querySelector('.action-area');
            if (actArea) actArea.style.display = 'block';
        }
        // Chưa trả lời → giữ nguyên trạng thái, KHÔNG hiện đáp án/giải thích
        // (tô xám, giữ bí mật để người dùng có thể làm lại đề sau này)

        if (hasDetail) {
            const answered = !!answersMap[qText] || answeredSet.has(qText);
            const stateCls = isCor ? 'q-correct' : (answered ? 'q-wrong' : 'q-skipped');
            gridHTML += `<div class="q-status-item ${stateCls}">${qText}</div>`;
        }
    });

    // Đổ kết quả vào modal
    const ccEl = document.getElementById('correctCountText');
    const tcEl = document.getElementById('totalCountText');
    const fsEl = document.getElementById('finalScoreText');
    const qsEl = document.getElementById('questionStatusGrid');
    if (ccEl) ccEl.innerText = a.correctCount || correctSet.size;
    if (tcEl) tcEl.innerText = a.totalQuestions || document.querySelectorAll('.question-block').length;
    if (fsEl) fsEl.innerText = a.score || 0;
    if (qsEl) qsEl.innerHTML = hasDetail
        ? gridHTML
        : '<div class="er-note">Bài làm cũ chưa lưu chi tiết từng câu nên không hiển thị bảng câu hỏi.</div>';
    const subAt = a.submittedAt && a.submittedAt.toDate ? a.submittedAt.toDate() : null;
    finalizeResultModal(Number(a.score) || 0, {
        review: true,
        total: a.totalQuestions || document.querySelectorAll('.question-block').length,
        correct: a.correctCount || correctSet.size,
        answered: a.answeredCount || 0,
        when: subAt ? subAt.getDate() + '/' + (subAt.getMonth() + 1) + '/' + subAt.getFullYear() + ' ' + String(subAt.getHours()).padStart(2, '0') + ':' + String(subAt.getMinutes()).padStart(2, '0') : ''
    });

    const rm = document.getElementById('examResultModal');
    if (rm) rm.style.display = 'flex';

    // Khôi phục nút "Câu hỏi" (navigator) với màu xanh/đỏ/xám theo từng câu + tự mở bảng
    if (typeof window.showExamNavigator === 'function') {
        window.showExamNavigator();
    }

    // Mở khóa audio (trang listening) để xem lại từng câu
    if (typeof window.unlockAudioAfterExam === 'function') {
        window.unlockAudioAfterExam();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.closeResultAndReview = () => {
    document.getElementById('examResultModal').style.display = 'none';
    // Điện thoại: bảng "Câu hỏi" phủ kín màn hình → đóng để thấy ngay đáp án
    if (window.innerWidth < 768 && typeof window._navClose === 'function') window._navClose();
    window.scrollTo({ top: 0, behavior: 'smooth' });
};