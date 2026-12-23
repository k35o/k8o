import { syncBrowserSupport } from '../src/features/browser-support/application/sync-browser-support.ts';

// プッシュ通知は本番の cron だけが送る
const summary = await syncBrowserSupport({
  trigger: 'manual',
  notify: async () => {},
});

console.log(summary);
