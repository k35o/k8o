import { syncBrowserSupport } from '../src/features/browser-support/application/sync-browser-support.ts';

// 通知は本番の cron だけが記録する
const summary = await syncBrowserSupport({
  trigger: 'manual',
  notify: async () => {},
});

console.log(summary);
