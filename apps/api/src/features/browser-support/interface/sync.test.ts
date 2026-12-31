import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { breakTable } from '../../../testing/break-table.ts';
import {
  stubWebFeatures,
  upstreamFeature,
  webFeaturesWith,
} from '../../../testing/stub-web-features.ts';
import { runBrowserSupportSync } from './sync.ts';

describe('runBrowserSupportSync', () => {
  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    stubWebFeatures('3.40.0', webFeaturesWith());
    await runBrowserSupportSync('cron');
    stubWebFeatures(
      '3.40.1',
      webFeaturesWith({
        'anchor-positioning': upstreamFeature('Anchor positioning', 'low'),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('更新の通知を、Browser Support のページの URL を付けて記録する', async () => {
      await runBrowserSupportSync('cron');

      await expect(db.query.pushLogs.findMany()).resolves.toMatchObject([
        {
          kind: 'browser_support_updated',
          title: '1件の機能がBaseline Newly availableになりました',
          body: 'Newly available: Anchor positioning',
          dedupeKey: 'browser-support:v3.40.1',
          url: 'https://k8o.me/browser-support',
        },
      ]);
    });
  });

  describe('異常系', () => {
    it('通知の記録に失敗しても、同期の結果を返す', async () => {
      await breakTable(db._schema.pushLogs);

      await expect(runBrowserSupportSync('cron')).resolves.toStrictEqual({
        result: 'applied',
        upstreamVersion: '3.40.1',
        detail: null,
        newlyCount: 1,
        widelyCount: 0,
        statusChangeCount: 0,
      });
    });
  });
});
