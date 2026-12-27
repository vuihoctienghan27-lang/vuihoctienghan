// Thanh tab dính đỉnh và vị trí cuộn riêng của từng tab
import { useEffect, useLayoutEffect, useRef } from 'react';

const STICK_TOP = 8; // khớp `top` của .cl-tabs (curriculum-learn.css) và .lesson-sub-tabs (classes/lesson.css)

// Cuộn qua thanh tab → ẩn navbar, thanh tab dính ở đỉnh. Trả về ref của vạch mốc đặt ngay trên thanh tab
export function useStickyTabs() {
  const sentinel = useRef(null);
  useEffect(() => {
    const { classList } = document.body;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top } = sentinel.current.getBoundingClientRect();
      const navbar = document.getElementById('globalNavbar');
      classList.toggle('cl-nav-hidden', top < (navbar ? 14 + navbar.offsetHeight : 70));
      classList.toggle('cl-tabs-stuck', top <= STICK_TOP + 1);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(update); };
    classList.add('cl-lesson-page');
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      classList.remove('cl-lesson-page', 'cl-nav-hidden', 'cl-tabs-stuck');
    };
  }, []);
  return sentinel;
}

// Quay lại tab cũ → về đúng chỗ đang đọc. Trả về hàm nhớ vị trí, gọi trước khi rời tab
export function useTabScroll(tab, sentinel) {
  const saved = useRef({});
  const shown = useRef(tab);
  useLayoutEffect(() => {
    if (shown.current === tab) return undefined;
    shown.current = tab;
    // Tab chưa mở lần nào: nếu đang ở dưới thanh tab thì về đầu nội dung
    const top = Math.max(0, sentinel.current.getBoundingClientRect().top + window.scrollY - STICK_TOP);
    const target = saved.current[tab] ?? Math.min(window.scrollY, top);
    const go = () => { if (Math.abs(window.scrollY - target) >= 2) window.scrollTo({ top: target, behavior: 'instant' }); };
    go();
    // Ảnh, nội dung hiện chậm làm trang chưa đủ dài → thử lại vài lần, thôi khi người dùng tự cuộn
    const timers = [50, 150, 350, 700, 1200].map((ms) => setTimeout(go, ms));
    const cancel = () => timers.forEach(clearTimeout);
    const events = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    events.forEach((e) => window.addEventListener(e, cancel, { passive: true }));
    return () => { cancel(); events.forEach((e) => window.removeEventListener(e, cancel)); };
  }, [tab, sentinel]);
  return () => { saved.current[tab] = window.scrollY; };
}
