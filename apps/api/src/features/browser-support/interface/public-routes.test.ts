import type { BaselineDataset } from '@repo/baseline/model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../../index.ts';
import { DAILY_CACHE_CONTROL } from '../../../shared/http/testing.ts';
import {
  findActiveDataset,
  findRecentFeatureChanges,
  findRecentSyncRuns,
} from '../infrastructure/browser-support-repository.ts';
import type { SyncRunSummary } from '../infrastructure/browser-support-repository.ts';

// app はほかの機能の repository も読み込み、DB のクライアントを作ってしまうので、空の db に差し替える
vi.mock('@repo/database', () => ({ db: {} }));
vi.mock('../infrastructure/browser-support-repository.ts', () => ({
  findActiveDataset: vi.fn(),
  findRecentFeatureChanges: vi.fn(),
  findRecentSyncRuns: vi.fn(),
}));

const ANCHOR_POSITIONING = {
  featureId: 'anchor-positioning',
  name: 'Anchor positioning',
  status: 'newly',
  baselineDate: '2026-04-01',
  resolvedDate: '2026-04-01',
  support: [{ browser: 'chrome', version: '125', date: '2024-05-14' }],
} as const satisfies BaselineDataset['features'][number];
const GRID = {
  featureId: 'grid',
  name: 'Grid',
  status: 'widely',
  baselineDate: '2020-01-15',
  resolvedDate: '2020-01-15',
  support: [{ browser: 'chrome', version: '57', date: '2017-03-09' }],
} as const satisfies BaselineDataset['features'][number];
const LIMITED_OLD = {
  featureId: 'limited-old',
  name: 'Limited old',
  status: 'limited',
  baselineDate: null,
  resolvedDate: '2024-01-15',
  support: [{ browser: 'chrome', version: '120', date: '2024-01-15' }],
} as const satisfies BaselineDataset['features'][number];
const ACTIVE_DATASET = {
  upstreamVersion: '3.34.2',
  ingestedAt: '2026-07-19T06:00:00.000Z',
  dataset: {
    schemaVersion: 2,
    upstreamVersion: '3.34.2',
    features: [ANCHOR_POSITIONING, GRID, LIMITED_OLD],
    redirects: { 'old-grid': 'grid' },
    minVersions: { chrome: '120' },
  },
} satisfies NonNullable<Awaited<ReturnType<typeof findActiveDataset>>>;
const FEATURE_CHANGE = {
  featureId: 'anchor-positioning',
  featureName: 'Anchor positioning',
  status: 'newly',
  previousStatus: null,
  upstreamVersion: '3.34.2',
  changedAt: '2026-07-19T06:00:00.000Z',
} as const;

const NOOP_RUN = {
  createdAt: '2026-07-19T06:00:00.000Z',
  result: 'noop',
  trigger: 'cron',
} as const;

// 読む件数を減らしても気づけるよう、固定の配列ではなく、渡された件数だけを新しい順に返す
const stubRuns = (runs: SyncRunSummary[]): void => {
  vi.mocked(findRecentSyncRuns).mockImplementation((limit) =>
    Promise.resolve(runs.slice(0, limit)),
  );
};

describe('/public/browser-support', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
    vi.mocked(findActiveDataset).mockResolvedValue(ACTIVE_DATASET);
    vi.mocked(findRecentFeatureChanges).mockResolvedValue([FEATURE_CHANGE]);
    stubRuns([NOOP_RUN]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('正常系', () => {
    describe('GET /public/browser-support', () => {
      const PATH = '/public/browser-support';

      it('いまの時刻で選んだ機能と、直近30日の更新を返す', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          dataset: {
            upstreamVersion: '3.34.2',
            ingestedAt: '2026-07-19T06:00:00.000Z',
          },
          features: [ANCHOR_POSITIONING, GRID],
          recentChanges: [FEATURE_CHANGE],
          generatedAt: '2026-07-20T00:00:00.000Z',
        });
        expect(findRecentFeatureChanges).toHaveBeenCalledWith(
          '2026-06-20T00:00:00.000Z',
          100,
        );
      });

      it('CDN に1時間持たせ、DB が落ちても古い値を返させる', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
      });
    });

    describe('GET /public/browser-support/recent-changes', () => {
      const PATH = '/public/browser-support/recent-changes';

      it('直近30日の更新だけを返し、機能の一覧は読まない', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          recentChanges: [FEATURE_CHANGE],
        });
        expect(findRecentFeatureChanges).toHaveBeenCalledWith(
          '2026-06-20T00:00:00.000Z',
          100,
        );
        expect(findActiveDataset).not.toHaveBeenCalled();
      });

      it('CDN に1時間持たせ、DB が落ちても古い値を返させる', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
      });
    });

    describe('GET /public/browser-support/features/:featureId', () => {
      const PATH = '/public/browser-support/features';

      it('機能の状態を返す', async () => {
        const res = await app.request(`${PATH}/grid`);

        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
        await expect(res.json()).resolves.toStrictEqual({ feature: GRID });
      });

      it('旧い ID は redirects で今の機能に解決する', async () => {
        const res = await app.request(`${PATH}/old-grid`);

        await expect(res.json()).resolves.toStrictEqual({ feature: GRID });
      });
    });

    describe('GET /public/browser-support/health', () => {
      const PATH = '/public/browser-support/health';

      beforeEach(() => {
        vi.setSystemTime(new Date('2026-07-20T09:00:00.000Z'));
      });

      it('同期が30時間以内に成功し、active のデータがあれば、ok と active のフロアを 200 で返す', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          status: 'ok',
          dataset: {
            upstreamVersion: '3.34.2',
            ingestedAt: '2026-07-19T06:00:00.000Z',
            minVersions: { chrome: '120' },
          },
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
          lastRun: NOOP_RUN,
        });
      });

      it('監視がいつも今の状態を読めるよう、CDN にもブラウザにも持たせない', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe('no-store');
        expect(res.headers.get('access-control-allow-origin')).toBe('*');
      });

      it('最後の run から続けて失敗していても、それより前の成功を心拍として数える', async () => {
        const cronFailedRun = {
          createdAt: '2026-07-20T06:00:00.000Z',
          result: 'fetch_failed',
          trigger: 'cron',
        } as const;
        const manualFailedRun = {
          createdAt: '2026-07-19T12:00:00.000Z',
          result: 'validation_failed',
          trigger: 'manual',
        } as const;
        stubRuns([cronFailedRun, manualFailedRun, NOOP_RUN]);

        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toMatchObject({
          status: 'ok',
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
          lastRun: cronFailedRun,
        });
      });

      it.each(['applied', 'skipped_major'] as const)(
        '%s の run も心拍として数える',
        async (result) => {
          stubRuns([{ ...NOOP_RUN, result }]);

          const res = await app.request(PATH);

          expect(res.status).toBe(200);
        },
      );
    });
  });

  describe('異常系', () => {
    describe('GET /public/browser-support/features/:featureId', () => {
      const PATH = '/public/browser-support/features';

      it.each([
        ['データに無い ID', 'unknown-feature', ACTIVE_DATASET],
        ['同期前の', 'grid', null],
      ])(
        '%sは 404 を返し、200 と同じだけキャッシュさせる',
        async (_, featureId, active) => {
          vi.mocked(findActiveDataset).mockResolvedValue(active);

          const res = await app.request(`${PATH}/${featureId}`);

          expect(res.status).toBe(404);
          expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
          await expect(res.json()).resolves.toStrictEqual({
            ok: false,
            error: 'not_found',
          });
        },
      );

      it.each([
        ['大文字を含む', 'Grid'],
        ['_ を含む', 'a_b'],
        ['ASCII でない', encodeURIComponent('あ')],
        ['101字の', 'a'.repeat(101)],
      ])(
        '%s ID は DB を読まずに 400 を返し、キャッシュさせない',
        async (_, featureId) => {
          const res = await app.request(`${PATH}/${featureId}`);

          expect(res.status).toBe(400);
          expect(res.headers.get('cache-control')).toBe('no-store');
          expect(findActiveDataset).not.toHaveBeenCalled();
          await expect(res.json()).resolves.toStrictEqual({
            ok: false,
            error: 'invalid_request',
          });
        },
      );
    });

    describe('GET /public/browser-support/health', () => {
      const PATH = '/public/browser-support/health';

      beforeEach(() => {
        vi.setSystemTime(new Date('2026-07-20T09:00:00.000Z'));
      });

      it('最後の成功から30時間たったら、stale を 503 で返し、キャッシュさせない', async () => {
        vi.setSystemTime(new Date('2026-07-20T12:00:00.000Z'));

        const res = await app.request(PATH);

        expect(res.status).toBe(503);
        expect(res.headers.get('cache-control')).toBe('no-store');
        await expect(res.json()).resolves.toMatchObject({
          status: 'stale',
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
        });
      });

      it.each(['fetch_failed', 'validation_failed', 'db_failed'] as const)(
        '直近の run が %s だけなら、stale を 503 で返す',
        async (result) => {
          stubRuns([{ ...NOOP_RUN, result }]);

          const res = await app.request(PATH);

          expect(res.status).toBe(503);
          await expect(res.json()).resolves.toMatchObject({
            status: 'stale',
            lastSuccessAt: null,
          });
        },
      );

      it('同期が生きていても active のデータが無ければ、stale を 503 で返し、フロアは null にする', async () => {
        vi.mocked(findActiveDataset).mockResolvedValue(null);

        const res = await app.request(PATH);

        expect(res.status).toBe(503);
        await expect(res.json()).resolves.toStrictEqual({
          status: 'stale',
          dataset: null,
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
          lastRun: NOOP_RUN,
        });
      });

      it.each([
        ['active のデータ', findActiveDataset],
        ['同期の履歴', findRecentSyncRuns],
      ] as const)(
        '%sを DB から読めなければ、中身を出さずに degraded を 503 で返し、キャッシュさせない',
        async (_, read) => {
          vi.mocked(read).mockRejectedValue(new Error('db secret'));

          const res = await app.request(PATH);

          expect(res.status).toBe(503);
          expect(res.headers.get('cache-control')).toBe('no-store');
          await expect(res.json()).resolves.toStrictEqual({
            status: 'degraded',
            dataset: null,
            lastSuccessAt: null,
            lastRun: null,
          });
        },
      );
    });
  });

  describe('エッジケース', () => {
    describe('GET /public/browser-support', () => {
      const PATH = '/public/browser-support';

      it('同期前で active のデータが無くても、更新の履歴は返す', async () => {
        vi.mocked(findActiveDataset).mockResolvedValue(null);

        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          dataset: null,
          features: [],
          recentChanges: [FEATURE_CHANGE],
          generatedAt: '2026-07-20T00:00:00.000Z',
        });
      });
    });

    describe('GET /public/browser-support/recent-changes', () => {
      const PATH = '/public/browser-support/recent-changes';

      it('直近30日に更新が無ければ、空の配列を返す', async () => {
        vi.mocked(findRecentFeatureChanges).mockResolvedValue([]);

        const res = await app.request(PATH);

        await expect(res.json()).resolves.toStrictEqual({ recentChanges: [] });
      });
    });

    describe('GET /public/browser-support/features/:featureId', () => {
      const PATH = '/public/browser-support/features';

      it('100字の ID は受け付けて DB を読む', async () => {
        const res = await app.request(`${PATH}/${'a'.repeat(100)}`);

        expect(res.status).toBe(404);
        expect(findActiveDataset).toHaveBeenCalledOnce();
      });
    });

    describe('GET /public/browser-support/health', () => {
      const PATH = '/public/browser-support/health';

      beforeEach(() => {
        vi.setSystemTime(new Date('2026-07-20T09:00:00.000Z'));
      });

      it('最後の成功から30時間に1ミリ秒足りなければ ok のまま', async () => {
        vi.setSystemTime(new Date('2026-07-20T11:59:59.999Z'));

        const res = await app.request(PATH);

        expect(res.status).toBe(200);
      });

      it('同期の履歴が無ければ、stale を 503 で返す', async () => {
        stubRuns([]);

        const res = await app.request(PATH);

        expect(res.status).toBe(503);
        await expect(res.json()).resolves.toMatchObject({
          status: 'stale',
          lastSuccessAt: null,
          lastRun: null,
        });
      });

      it('query 付きの GET は DB を読まずに 400 を返す', async () => {
        const res = await app.request(`${PATH}?v=1`);

        expect(res.status).toBe(400);
        expect(findRecentSyncRuns).not.toHaveBeenCalled();
      });
    });
  });
});
