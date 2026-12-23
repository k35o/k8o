import { syncBrowserSupport } from '../src/features/browser-support/application/sync-browser-support.ts';

// 取り込めなくても止めない。前に取り込んだデータがあれば main はビルドでき、無ければ main のビルドが止まる。
// プッシュ通知は本番の cron だけが送る
const summary = await syncBrowserSupport({
  trigger: 'manual',
  notify: async () => {},
});

console.log(summary);
