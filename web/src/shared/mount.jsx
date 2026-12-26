import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

// Vẽ xong ngay trước DOMContentLoaded, để script cũ (hero-rain.js…) tìm thấy phần tử như ở trang tĩnh
export function mount(element) {
  const root = createRoot(document.getElementById('root'));
  flushSync(() => root.render(element));
}
