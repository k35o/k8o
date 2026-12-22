import { fileURLToPath } from 'node:url';

import betterCssModules from '@better-css-modules/vite';
import { defineConfig } from 'vite';

import { siteFonts } from '../src/site/site-fonts.ts';

// Storybook とその vitest の project が読む。部品を描くのに要る CSS の扱いとフォントと alias だけを
// アプリの vite.config.ts とそろえる
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  plugins: [siteFonts, betterCssModules()],
  // react-dom/server は story の下ごしらえ（url-state-story.ts）だけが読む。それを読む前に作った依存の
  // 事前バンドルが残っていると、Vite が実行中に見つけて読み込み直し、走っている story がすべて落ちる
  optimizeDeps: { include: ['react-dom/server'] },
  css: { transformer: 'lightningcss' },
});
