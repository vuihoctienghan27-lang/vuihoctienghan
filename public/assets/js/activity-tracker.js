/* ==========================================================================
   ACTIVITY-TRACKER.JS
   Theo dõi thời gian học chủ động: đề thi & vocab game mypage
   - Dừng khi: đổi tab, idle 10 phút, chưa chọn chế độ học
   - Cứ 10 phút hợp lệ → +5 EXP
   - Mỗi giờ học đủ hôm nay → +N*10 EXP thưởng
   - Reset hàng ngày theo múi giờ thiết bị
   ========================================================================== */
(function () {
    'use strict';

    const IDLE_MS   = 10 * 60 * 1000; // 10 phút không tương tác → dừng
    const TICK_MS   = 60 * 1000;      // Kiểm tra mỗi 1 phút

    let uid             = null;
    let db              = null;
    let tabVisible      = !document.hidden;
    let lastActivity    = Date.now();
    let ticker          = null;
    let localTodayMins  = 0;  // Đã học bao nhiêu phút hôm nay (đọc từ Firestore)
    let hourBonusGiven  = 0;  // Số giờ đã thưởng bonus hôm nay
    let initDone        = false;

    /* ---------- Helpers ---------- */
    function localDate() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    }

    function isPageLearning() {
        const path = window.location.pathname;
        if (path.includes('mypage.html')) {
            // mypage: chỉ khi modal game vocab đang mở
            const modal = document.getElementById('studyModal');
            return !!(modal && modal.style.display === 'flex');
        }
        // Trang đề thi: chỉ khi học viên đã chọn chế độ
        return !!window.learningActive;
    }

    function isTracking() {
        return uid && tabVisible && !isIdle() && isPageLearning();
    }

    function isIdle() {
        return Date.now() - lastActivity > IDLE_MS;
    }

    /* ---------- Gộp dữ liệu ghi sai chỗ của bản cũ ----------
       Bản cũ dùng set(merge) với khoá 'dailyStudyData.2026-12-26': set() không hiểu dấu chấm là đường dẫn,
       nên số phút nằm ở một trường riêng có tên chứa dấu chấm. Trả về { trường cũ: [map, ngày, giá trị sau gộp] }. */
    function legacyDays(data) {
        const out = {};
        Object.keys(data).forEach(key => {
            const m = key.match(/^(dailyStudyData|hourBonusData)\.(\d{4}-\d{2}-\d{2})$/);
            if (!m) return;
            const now = Number(data[m[1]]?.[m[2]]) || 0, old = Number(data[key]) || 0;
            out[key] = [m[1], m[2], m[1] === 'dailyStudyData' ? now + old : Math.max(now, old)];
        });
        return out;
    }

    // Dùng transaction để hai tab mở cùng lúc không cộng trùng
    function mergeLegacyDays(ref) {
        const FieldPath = firebase.firestore.FieldPath;
        return db.runTransaction(async tx => {
            const snap = await tx.get(ref);
            const args = [];
            Object.entries(legacyDays(snap.data() || {})).forEach(([key, [map, day, value]]) => {
                args.push(new FieldPath(map, day), value, new FieldPath(key), firebase.firestore.FieldValue.delete());
            });
            if (args.length) tx.update(ref, ...args);
        });
    }

    /* ---------- Khởi tạo trạng thái từ Firestore ---------- */
    async function initState() {
        if (!uid || !db) return;
        const today = localDate();
        try {
            const ref = db.collection('users').doc(uid);
            let snap = await ref.get();
            if (snap.exists && Object.keys(legacyDays(snap.data())).length) {
                await mergeLegacyDays(ref);
                snap = await ref.get();
            }
            if (snap.exists) {
                const data = snap.data();
                localTodayMins  = (data.dailyStudyData?.[today]) || 0;
                hourBonusGiven  = (data.hourBonusData?.[today]) || 0;
            }
        } catch(e) { console.log('[Tracker] Init error:', e); }
        initDone = true;
    }

    /* ---------- Tick mỗi phút ---------- */
    async function tick() {
        if (!initDone || !isTracking()) return;

        const today = localDate();
        localTodayMins++;

        // EXP nền (5 EXP / 10 phút) được tính ở phần hiển thị từ totalStudyMinutes,
        // nên ở đây CHỈ cộng thêm bonus giờ vào bonusEXP (tránh đếm EXP 2 lần).
        const newHours = Math.floor(localTodayMins / 60);
        const prevHourBonusGiven = hourBonusGiven;
        let hourExp = 0;
        if (newHours > hourBonusGiven) {
            for (let h = hourBonusGiven + 1; h <= newHours; h++) {
                hourExp += h * 10; // 1h: 10, 2h: 20, 3h: 30 ...
            }
            hourBonusGiven = newHours;
        }

        // Ghi Firestore — studyTickAt / bonusEXPAt là mốc thời gian server mà firestore.rules
        // dùng để giới hạn tốc độ cộng phút học / EXP (chống tự sửa điểm).
        try {
            const updates = {
                // Phải là object lồng nhau: set(merge) không hiểu khoá dạng 'dailyStudyData.<ngày>'
                dailyStudyData: { [today]: firebase.firestore.FieldValue.increment(1) },
                totalStudyMinutes: firebase.firestore.FieldValue.increment(1),
                studyTickAt: firebase.firestore.FieldValue.serverTimestamp(),
            };
            if (hourExp > 0) {
                updates.bonusEXP = firebase.firestore.FieldValue.increment(hourExp);
                updates.bonusEXPAt = firebase.firestore.FieldValue.serverTimestamp();
                updates.hourBonusData = { [today]: newHours };
            }
            await db.collection('users').doc(uid).set(updates, { merge: true });
            if (hourExp > 0) {
                setTimeout(() => {
                    if (typeof Swal !== 'undefined') {
                        Swal.fire({icon: 'success', title: 'Hoàn thành giờ học!', text: `🎉 Tuyệt vời! Bạn đã học ${newHours} giờ hôm nay và nhận ${hourExp} EXP thưởng!`, confirmButtonColor: '#2563eb'});
                    } else {
                        alert(`🎉 Tuyệt vời! Bạn đã học ${newHours} giờ hôm nay và nhận ${hourExp} EXP thưởng!`);
                    }
                }, 200);
            }
        } catch(e) {
            // Bị từ chối (vd. tab khác vừa ghi, hoặc trùng lúc cộng EXP khác) → hoàn tác để phút sau thử lại
            localTodayMins--;
            hourBonusGiven = prevHourBonusGiven;
            console.log('[Tracker] Write error:', e);
        }
    }

    /* ---------- Khởi động ---------- */
    // Cho trang khác báo "đang học" khi không có tương tác chuột/phím (VD: đang xem video)
    window.markLearningActivity = function () { lastActivity = Date.now(); };

    function start(userId, firestore) {
        uid = userId;
        db  = firestore;

        // Phát hiện tương tác
        ['mousemove','mousedown','keydown','touchstart','scroll','click'].forEach(evt => {
            document.addEventListener(evt, () => { lastActivity = Date.now(); }, { passive: true });
        });

        // Phát hiện đổi tab
        document.addEventListener('visibilitychange', () => {
            tabVisible = !document.hidden;
            if (!document.hidden) lastActivity = Date.now();
        });

        initState().then(() => {
            ticker = setInterval(tick, TICK_MS);
        });
    }

    /* ---------- Chờ Firebase ---------- */
    function tryStart() {
        if (typeof firebase === 'undefined') { setTimeout(tryStart, 500); return; }
        firebase.auth().onAuthStateChanged(user => {
            if (user) start(user.uid, firebase.firestore());
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', tryStart);
    } else {
        tryStart();
    }
})();
