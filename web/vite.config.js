import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

// Mỗi trang React = 1 dòng ở đây. File HTML vẫn nằm trong public/ và nạp /assets/react/<tên>.js + .css.
const pages = {
  leaderboard: at('./src/leaderboard/main.jsx'),
  mistakes: at('./src/mistakes/main.jsx'),
  dict: at('./src/dict/main.jsx'),
  mypage: at('./src/mypage/main.jsx'),
  vocab: at('./src/vocab/main.jsx'),
  duel: at('./src/duel/main.jsx'),
  curriculum: at('./src/lesson/curriculum-main.jsx'),
  lesson: at('./src/lesson/main.jsx'),
  classes: at('./src/classes/main.jsx'),
  'curriculum-admin': at('./src/admin/main.jsx'),
  'hanhan-day': at('./src/hanhan/main.jsx'),
};

export default defineConfig({
  plugins: [react()],
  base: '/assets/react/',
  publicDir: false,
  build: {
    outDir: at('../public/assets/react'),
    emptyOutDir: true, // thư mục này CHỈ chứa file build, không đặt gì khác vào
    rollupOptions: {
      input: pages,
      output: {
        // Tên cố định để HTML trỏ thẳng tới; firebase.json đặt no-cache nên trình duyệt luôn hỏi lại bản mới
        entryFileNames: '[name].js',
        chunkFileNames: 'chunk-[name].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
});
