import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { breakTable } from '../../../testing/break-table.ts';
import {
  stubWebFeatures,
  upstreamFeature,
  webFeaturesWith,
} from '../../../testing/stub-web-features.ts';
import { syncBrowserSupport } from './sync-browser-support.ts';
import type { SyncNotifier } from './sync-browser-support.ts';

const activeVersion = async (): Promise<string | undefined> =>
  (await db.query.browserSupportDatasets.findMany()).find(
    ({ state }) => state === 'active',
  )?.upstreamVersion;

const storedAlerts = async (): Promise<
  Array<{ title: string; body: string; dedupeKey: string }>
> =>
  (await db.query.browserSupportAlerts.findMany()).map(
    ({ title, body, dedupeKey }) => ({ title, body, dedupeKey }),
  );

const lastRun = async (): Promise<unknown> =>
  (await db.query.browserSupportSyncRuns.findMany()).at(-1);

describe('syncBrowserSupport', () => {
  const notify = vi.fn<SyncNotifier>();

  const sync = (): ReturnType<typeof syncBrowserSupport> =>
    syncBrowserSupport({ trigger: 'cron', notify });

  const importVersion310 = async (): Promise<void> => {
    stubWebFeatures(
      '3.1.0',
      webFeaturesWith({ a: upstreamFeature('A', 'low', '122') }),
    );
    await sync();
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-10-09T06:00:00.000Z'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    notify.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('機能の状態が前回と変わらない新しい版は、取り込んで applied を返し、通知しない', async () => {
      await importVersion310();
      stubWebFeatures(
        '3.2.0',
        webFeaturesWith({ a: upstreamFeature('A', 'low', '122') }),
      );

      const summary = await sync();

      expect(summary.result).toBe('applied');
      await expect(activeVersion()).resolves.toBe('3.2.0');
      expect(notify).not.toHaveBeenCalled();
    });

    it('機能が baseline に届けば更新を通知し、フロアの変化と警告は通知せずに警報として残す', async () => {
      await importVersion310();
      stubWebFeatures(
        '3.2.0',
        webFeaturesWith({
          a: upstreamFeature('A', 'high', '121'),
          b: upstreamFeature('B', 'low', '121'),
          x: { kind: 'unknown' },
        }),
      );

      const summary = await sync();

      expect(summary).toStrictEqual({
        newlyCount: 1,
        widelyCount: 0,
        statusChangeCount: 1,
        result: 'applied',
        upstreamVersion: '3.2.0',
        detail: 'skipped: 1件',
      });
      expect(notify).toHaveBeenCalledExactlyOnceWith({
        title:
          '1件の機能がBaseline Newly available、1件がWidely availableになりました',
        body: 'Newly available: B / Widely available: A',
        dedupeKey: 'browser-support:v3.2.0',
      });
      await expect(storedAlerts()).resolves.toStrictEqual([
        {
          title: 'Browser Support: 最低対応バージョンが変化',
          body: 'v3.2.0 でブラウザ最低版フロアが変わりました。外形監視が本番のサイトをデプロイし直し、ビルドのターゲットを合わせます。',
          dedupeKey: 'browser-support:alert:min-versions:v3.2.0',
        },
        {
          title: 'Browser Support同期: 警告',
          body: 'v3.2.0: minVersionsが下がった: chrome 122 -> 121',
          dedupeKey: 'browser-support:alert:warning:v3.2.0',
        },
      ]);
      await expect(
        db.query.browserSupportFeatureChanges.findMany(),
      ).resolves.toMatchObject([
        {
          featureId: 'b',
          featureName: 'B',
          status: 'newly',
          previousStatus: null,
        },
        {
          featureId: 'a',
          featureName: 'A',
          status: 'widely',
          previousStatus: 'newly',
        },
      ]);
    });

    it('取り込み済みの版なら noop を返し、通知しない', async () => {
      await importVersion310();

      const summary = await sync();

      expect(summary.result).toBe('noop');
      expect(notify).not.toHaveBeenCalled();
    });

    it('force を付ければ、取り込み済みの版でも取り込み直す', async () => {
      await importVersion310();
      stubWebFeatures(
        '3.1.0',
        webFeaturesWith({ a: upstreamFeature('A', 'high', '122') }),
      );

      const summary = await syncBrowserSupport({
        trigger: 'manual',
        force: true,
        notify,
      });

      expect(summary.result).toBe('applied');
      await expect(
        db.query.browserSupportFeatureChanges.findMany(),
      ).resolves.toMatchObject([{ featureId: 'a', status: 'widely' }]);
    });

    it('変化の無い回も、同期の履歴に残す', async () => {
      await importVersion310();

      await sync();

      await expect(lastRun()).resolves.toMatchObject({
        trigger: 'cron',
        result: 'noop',
        upstreamVersion: '3.1.0',
        createdAt: '2026-10-09T06:00:00.000Z',
      });
    });
  });

  describe('異常系', () => {
    it('上流のメジャーが変わったら取り込まず、通知せずに警報を残す', async () => {
      await importVersion310();
      stubWebFeatures('4.0.1', webFeaturesWith());

      const summary = await sync();

      expect(summary).toMatchObject({
        result: 'skipped_major',
        upstreamVersion: '4.0.1',
        detail: 'supported=3',
      });
      await expect(storedAlerts()).resolves.toStrictEqual([
        {
          title: 'Browser Support同期: 上流メジャーバージョン変化',
          body: 'web-features v4.0.1 が公開されています。変換・検証の対応後に SUPPORTED_MAJOR を更新してください。それまで前回データで表示を継続します。',
          dedupeKey: 'browser-support:alert:major:v4',
        },
      ]);
      expect(notify).not.toHaveBeenCalled();
      await expect(activeVersion()).resolves.toBe('3.1.0');
    });

    it('検証で違反があれば取り込まず、違反の内容を警報に残す', async () => {
      await importVersion310();
      stubWebFeatures(
        '3.2.0',
        webFeaturesWith({
          grid: { kind: 'moved' },
        }),
      );

      const summary = await sync();

      expect(summary).toMatchObject({
        result: 'validation_failed',
        detail: '番人featureが見つからない: grid',
      });
      await expect(storedAlerts()).resolves.toStrictEqual([
        {
          title: 'Browser Support同期: 検証で拒否',
          body: 'v3.2.0: 番人featureが見つからない: grid',
          dedupeKey: 'browser-support:alert:invariant:v3.2.0',
        },
      ]);
      await expect(activeVersion()).resolves.toBe('3.1.0');
    });

    it('警報を残せなくても、同期の結果を返して履歴に残す', async () => {
      stubWebFeatures('4.0.1', webFeaturesWith());
      await breakTable(db._schema.browserSupportAlerts);

      const summary = await sync();

      expect(summary.result).toBe('skipped_major');
      await expect(lastRun()).resolves.toMatchObject({
        result: 'skipped_major',
      });
    });

    it('どの配布元からも取得できなければ fetch_failed を返し、通知しない', async () => {
      stubWebFeatures('3.2.0', null);

      const summary = await sync();

      expect(summary).toMatchObject({
        result: 'fetch_failed',
        upstreamVersion: '3.2.0',
        detail: expect.stringContaining('HTTP 503'),
      });
      expect(notify).not.toHaveBeenCalled();
    });

    it('取り込みの途中で DB が失敗したら db_failed を返し、前の版を残して通知しない', async () => {
      await importVersion310();
      stubWebFeatures(
        '3.2.0',
        webFeaturesWith({ a: upstreamFeature('A', 'high', '122') }),
      );
      await breakTable(db._schema.browserSupportFeatureChanges);

      const summary = await sync();

      expect(summary.result).toBe('db_failed');
      await expect(activeVersion()).resolves.toBe('3.1.0');
      expect(notify).not.toHaveBeenCalled();
    });
  });

  describe('エッジケース', () => {
    it('取り込み済みの版が45日を超えて変わらなければ、上流の停滞を警報に残す', async () => {
      await importVersion310();
      // 取り込みから 46 日後
      vi.setSystemTime(new Date('2026-11-24T06:00:00.000Z'));

      const summary = await sync();

      expect(summary.result).toBe('noop');
      await expect(storedAlerts()).resolves.toStrictEqual([
        {
          title: 'Browser Support同期: 上流リリースが停滞',
          body: 'web-features が 45 日以上更新されていません(現行 v3.1.0)。上流の動向を確認してください。',
          dedupeKey: 'browser-support:alert:stale:v3.1.0',
        },
      ]);
    });

    it('初回の取り込みは、全件が新規になるので更新を通知せず、履歴にも残さない', async () => {
      stubWebFeatures(
        '3.2.0',
        webFeaturesWith({ a: upstreamFeature('A', 'low') }),
      );

      const summary = await sync();

      expect(summary).toMatchObject({
        result: 'applied',
        newlyCount: 0,
        widelyCount: 0,
        statusChangeCount: 0,
      });
      await expect(
        db.query.browserSupportFeatureChanges.findMany(),
      ).resolves.toStrictEqual([]);
      expect(notify).not.toHaveBeenCalled();
    });
  });
});
