import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { recordPushLog } from '../../push-notification/interface/commands.ts';
import { syncBrowserSupport } from '../application/sync-browser-support.ts';
import { runBrowserSupportSync } from './sync.ts';

vi.mock('../../push-notification/interface/commands.ts', () => ({
  recordPushLog: vi.fn(),
}));
vi.mock('../application/sync-browser-support.ts', () => ({
  syncBrowserSupport: vi.fn(),
}));

const SUMMARY = {
  result: 'applied',
  upstreamVersion: '3.40.1',
  detail: null,
  newlyCount: 1,
  widelyCount: 0,
  statusChangeCount: 0,
} as const;

describe('runBrowserSupportSync', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(syncBrowserSupport).mockImplementation(async ({ notify }) => {
      await notify({
        title: '1件の機能がBaseline Newly availableになりました',
        body: 'Newly available: Anchor positioning',
        dedupeKey: 'browser-support:3.40.1',
      });
      return SUMMARY;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('更新の通知を、Browser Support のページの URL を付けて記録する', async () => {
      await runBrowserSupportSync('cron');

      expect(recordPushLog).toHaveBeenCalledExactlyOnceWith({
        kind: 'browser_support_updated',
        title: '1件の機能がBaseline Newly availableになりました',
        body: 'Newly available: Anchor positioning',
        dedupeKey: 'browser-support:3.40.1',
        url: 'https://k8o.me/browser-support',
      });
    });
  });

  describe('異常系', () => {
    it('通知の記録に失敗しても、同期の結果を返す', async () => {
      vi.mocked(recordPushLog).mockRejectedValue(new Error('db'));

      await expect(runBrowserSupportSync('cron')).resolves.toStrictEqual(
        SUMMARY,
      );
    });
  });
});
