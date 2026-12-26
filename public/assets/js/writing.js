// Kích hoạt theo dõi thời gian học cho activity-tracker.js (trang writing không có exam.js)
window.learningActive = true;

// Kiểm tra mảng từ khóa có tồn tại trong bài làm không
function checkKeywords(text, keywordsArray) {
    return keywordsArray.some(kw => text.includes(kw));
}

// Logic chuyển Tab chung
function openTab(tabId, btn, contentClass) {
    let container = btn.parentElement.parentElement;
    container.querySelectorAll(contentClass).forEach(el => el.classList.remove('active'));
    btn.parentElement.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    btn.classList.add('active');
}

// --- LOGIC SÁCH TƯƠNG TÁC CÂU 53 ---
let currentBookPage = 0;
let bookState = "study"; // Các trạng thái: study -> testing -> checked
let globalBookData = []; // Mảng dữ liệu chứa nội dung sách của từng đề thi

// Khởi tạo sách khi mở trang
function initBook(dataArray) {
    globalBookData = dataArray;
    currentBookPage = 0;
    loadBookPage();
}

function loadBookPage() {
    document.getElementById('book-vi').innerText = globalBookData[currentBookPage].vi;
    document.getElementById('book-ko-text').innerText = globalBookData[currentBookPage].ko;
    document.getElementById('book-page-indicator').innerText = `${currentBookPage + 1} / ${globalBookData.length}`;
    
    bookState = "study";
    let btn = document.getElementById('bookToggleBtn');
    btn.innerText = "Luyện tập";
    
    /* CHÍNH LÀ DÒNG NÀY: Giữ lại class action-btn để không bị mất căn giữa */
    btn.className = "btn-action action-btn"; 
    
    btn.style.background = ""; 
    
    document.getElementById('book-ko-text').style.display = "block";
    document.getElementById('book-ko-input-area').style.display = "none";
    document.getElementById('book-input').value = "";
    document.getElementById('diff-result-box').style.display = "none";
    document.getElementById('diff-correct-ans').style.display = "none";
}

function changePage(step) {
    currentBookPage += step;
    if(currentBookPage < 0) currentBookPage = 0;
    if(currentBookPage >= globalBookData.length) currentBookPage = globalBookData.length - 1;
    loadBookPage();
}

function handleBookAction() {
    let btn = document.getElementById('bookToggleBtn');
    let koText = document.getElementById('book-ko-text');
    let inputArea = document.getElementById('book-ko-input-area');

    if (bookState === "study") {
        bookState = "testing";
        btn.innerText = "Đáp án";
        btn.style.background = "#059669"; // Màu Xanh lá
        koText.style.display = "none";
        inputArea.style.display = "block";
        document.getElementById('book-input').focus();
    } else if (bookState === "testing") {
        if (!runDiffCheck()) return; // chưa gõ gì thì ở lại chờ người học nhập
        bookState = "checked";
        btn.innerText = "Học lại";
        btn.style.background = "#d97706"; // Màu Cam
    } else if (bookState === "checked") {
        loadBookPage();
    }
}

// Thuật toán Diff LCS - Chấm lỗi N ký tự thông minh
function runDiffCheck() {
    let userInput = document.getElementById('book-input').value.trim();
    let correctAns = globalBookData[currentBookPage].ko;
    
    if(userInput === "") {
        const msg = "Vui lòng nhập đáp án của bạn trước khi xem!";
        if (window.Swal) Swal.fire({ icon: 'info', text: msg, confirmButtonColor: '#2563eb' }); else alert(msg);
        return false;
    }

    let a = userInput.split(/\s+/);
    let b = correctAns.split(/\s+/);
    
    let matrix = Array(a.length + 1).fill().map(() => Array(b.length + 1).fill(0));
    for(let i=1; i<=a.length; i++){
        for(let j=1; j<=b.length; j++){
            if(a[i-1] === b[j-1]) matrix[i][j] = matrix[i-1][j-1] + 1;
            else matrix[i][j] = Math.max(matrix[i-1][j], matrix[i][j-1]);
        }
    }

    let i = a.length, j = b.length, res = [];
    while(i>0 || j>0){
        if(i>0 && j>0 && a[i-1] === b[j-1]){ res.unshift(`<span class="diff-correct">${a[i-1]}</span>`); i--; j--; }
        else if (j>0 && (i===0 || matrix[i][j-1] >= matrix[i-1][j])) { res.unshift(`<span class="diff-missing">${b[j-1]}</span>`); j--; }
        else if (i>0 && (j===0 || matrix[i][j-1] < matrix[i-1][j])) { res.unshift(`<span class="diff-added">${a[i-1]}</span>`); i--; }
    }

    let box = document.getElementById('diff-result-box');
    box.innerHTML = res.join(" ");
    box.style.display = 'block';

    let ans = document.getElementById('diff-correct-ans');
    ans.innerText = `Câu chuẩn: ${correctAns}`;
    ans.style.display = 'block';
    return true;
}

// --- LƯU NHÁP CÂU 51, 52 TRÊN MÁY NGƯỜI HỌC ---
// Lỡ tải lại trang thì chữ đã gõ vẫn còn. Mỗi tài khoản một bản nháp, máy dùng chung không thấy bài của nhau.
(function () {
    if (!/\/topik\d+(\.html)?$/.test(location.pathname)) return;
    const page = location.pathname.replace(/\.html$/, '');
    let key = null;
    const fields = () => document.querySelectorAll('textarea[id^="ans-"]');

    // Ô đáp án cao đúng bằng phần chữ đã gõ, để không chiếm chỗ của đề bài
    function fit(f) {
        f.style.height = 'auto';
        f.style.height = (f.scrollHeight + f.offsetHeight - f.clientHeight) + 'px';
    }

    function save() {
        if (!key) return;
        const text = {};
        fields().forEach(f => { if (f.value.trim()) text[f.id] = f.value; });
        try {
            if (Object.keys(text).length) localStorage.setItem(key, JSON.stringify(text));
            else localStorage.removeItem(key);
        } catch (e) { /* bộ nhớ đầy hoặc bị chặn */ }
    }

    function restore(user) {
        key = 'writingDraft:' + (user ? user.uid : 'guest') + ':' + page;
        let text = {};
        try { text = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { /* không có bản nháp */ }
        fields().forEach(f => { if (!f.value && text[f.id]) f.value = text[f.id]; fit(f); });
    }

    document.addEventListener('DOMContentLoaded', () => {
        // Theo dõi bề rộng: xoay điện thoại hoặc nút "Xem phân tích" hiện ra thì chữ xuống dòng khác đi
        const widths = new WeakMap();
        const watch = new ResizeObserver(list => list.forEach(({ target: f }) => {
            if (widths.get(f) !== f.offsetWidth) { widths.set(f, f.offsetWidth); fit(f); }
        }));
        fields().forEach(f => { f.rows = 1; fit(f); watch.observe(f); });
        document.addEventListener('input', (e) => { if (e.target.matches('textarea[id^="ans-"]')) { fit(e.target); save(); } });
        if (typeof firebase !== 'undefined' && firebase.auth) firebase.auth().onAuthStateChanged(restore);
        else restore(null);
    });
})();

// --- GIAO DIỆN ĐỀ VIẾT: thanh nhảy câu, nút mở/đóng phân tích, nền sáng cho biểu đồ ---
document.addEventListener('DOMContentLoaded', () => {
    if (!/\/topik\d+(\.html)?$/.test(location.pathname)) return;

    // Thanh nhảy nhanh Câu 51–54
    const sections = [...document.querySelectorAll('.wrapper')].filter(w => w.querySelector('.section-title'));
    const bar = document.createElement('nav');
    bar.className = 'q-jump';
    bar.setAttribute('aria-label', 'Chọn câu');
    const buttons = sections.map(sec => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = sec.querySelector('.section-title').firstChild.textContent.trim();
        b.addEventListener('click', () => sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
        bar.appendChild(b);
        return b;
    });
    document.body.appendChild(bar);
    let queued = false;
    const mark = () => {
        queued = false;
        let now = 0;
        sections.forEach((sec, i) => { if (sec.getBoundingClientRect().top < innerHeight * 0.4) now = i; });
        buttons.forEach((b, i) => {
            b.classList.toggle('active', i === now);
            if (i === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        });
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();

    // Nút "Xem phân tích": bấm lần nữa thì đóng lại; chữ trên nút theo đúng trạng thái đang mở/đóng
    document.querySelectorAll('[id^="btn-exp-"]').forEach(btn => {
        const box = document.getElementById(btn.id.replace('btn-', ''));
        if (!box) return;
        const sync = () => {
            const open = box.style.display === 'block';
            const text = open ? 'Ẩn phân tích' : 'Xem phân tích';
            if (btn.dataset.state !== text) { btn.dataset.state = text; btn.textContent = text; }
            btn.setAttribute('aria-expanded', open);
            if (open) btn.style.display = ''; // chấm xong phân tích tự mở thì phải có nút để đóng
        };
        btn.removeAttribute('onclick');
        btn.addEventListener('click', () => { box.style.display = box.style.display === 'block' ? 'none' : 'block'; });
        new MutationObserver(sync).observe(box, { attributes: true, attributeFilter: ['style'] });
        sync();
    });
});
