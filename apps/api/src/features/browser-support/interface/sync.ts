// push-notification は別 feature だが、通知の配線は HTTP 境界(interface)の責務と
// して interface 間 import を許容する。application 層は SyncNotifier に依存するだけ。
import { sendPushNotification } from '../../push-notification/interface/commands.ts';
import { syncBrowserSupport } from '../application/sync-browser-support.ts';
import type {
  BrowserSupportSyncTrigger,
  SyncSummary,
} from '../application/sync-browser-support.ts';

const BROWSER_SUPPORT_URL = 'https://k8o.me/browser-support';

export function runBrowserSupportSync(
  trigger: BrowserSupportSyncTrigger,
  { force = false }: { force?: boolean } = {},
): Promise<SyncSummary> {
  return syncBrowserSupport({
    trigger,
    force,
    notify: async (notification) => {
      try {
        await sendPushNotification({
          kind: 'browser_support_updated',
          ...notification,
          url: BROWSER_SUPPORT_URL,
        });
      } catch (error) {
        // 通知失敗で同期を止めない。基準はDBに置換済みなので二重取り込みは起きない。
        console.error('プッシュ通知の送信に失敗しました:', error);
      }
    },
  });
}

export type { SyncSummary } from '../application/sync-browser-support.ts';
