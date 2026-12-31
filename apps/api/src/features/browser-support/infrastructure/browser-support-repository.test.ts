import type { BaselineDataset } from '@repo/baseline/model';
import { db } from '@repo/database';
import { eq } from '@repo/database/orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyDataset,
  findActiveDataset,
  findActiveDatasetMeta,
  findRecentFeatureChanges,
  findRecentSyncAlerts,
  findRecentSyncRuns,
  recordSyncAlert,
  recordSyncRun,
} from './browser-support-repository.ts';
import type { FeatureChangeInput } from './browser-support-repository.ts';

const NOW = '2026-10-09T06:00:00.000Z';
const LONG_AGO = '2000-01-01T00:00:00.000Z';

const datasetOf = (upstreamVersion: string): BaselineDataset => ({
  schemaVersion: 2,
  upstreamVersion,
  features: [
    {
      featureId: 'grid',
      name: 'Grid',
      status: 'widely',
      baselineDate: '2020-01-15',
      resolvedDate: '2020-01-15',
      support: [{ browser: 'chrome', version: '57', date: '2017-03-09' }],
    },
  ],
  redirects: { 'old-grid': 'grid' },
  minVersions: { chrome: '120' },
});

const ANCHOR_POSITIONING: FeatureChangeInput = {
  featureId: 'anchor-positioning',
  featureName: 'Anchor positioning',
  status: 'newly',
  previousStatus: null,
};
const GRID: FeatureChangeInput = {
  featureId: 'grid',
  featureName: 'Grid',
  status: 'widely',
  previousStatus: 'newly',
};

const storedVersions = async (): Promise<
  Array<{ upstreamVersion: string; state: string }>
> =>
  (await db.query.browserSupportDatasets.findMany())
    .toSorted((a, b) => a.id - b.id)
    .map(({ upstreamVersion, state }) => ({ upstreamVersion, state }));

describe('browser-support-repository', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date(NOW));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('取り込んだデータセットを、版と時刻を添えて返す', async () => {
      await applyDataset(datasetOf('3.40.0'), []);

      await expect(findActiveDataset()).resolves.toStrictEqual({
        upstreamVersion: '3.40.0',
        ingestedAt: NOW,
        dataset: datasetOf('3.40.0'),
      });
      await expect(findActiveDatasetMeta()).resolves.toStrictEqual({
        upstreamVersion: '3.40.0',
        ingestedAt: NOW,
      });
    });

    it('6 つの版を取り込むと、最後の版だけが active になり、その前の新しい 3 つの版だけが残る', async () => {
      for (const minor of [1, 2, 3, 4, 5, 6]) {
        await applyDataset(datasetOf(`3.${minor}.0`), []);
      }

      await expect(storedVersions()).resolves.toStrictEqual([
        { upstreamVersion: '3.3.0', state: 'superseded' },
        { upstreamVersion: '3.4.0', state: 'superseded' },
        { upstreamVersion: '3.5.0', state: 'superseded' },
        { upstreamVersion: '3.6.0', state: 'active' },
      ]);
      await expect(findActiveDatasetMeta()).resolves.toMatchObject({
        upstreamVersion: '3.6.0',
      });
    });

    it('状態の変わった機能を、版と時刻を添えて新しい順に、渡した件数まで返す', async () => {
      await applyDataset(datasetOf('3.40.0'), [ANCHOR_POSITIONING]);
      vi.setSystemTime(new Date('2026-10-10T06:00:00.000Z'));
      await applyDataset(datasetOf('3.41.0'), [
        GRID,
        { ...GRID, featureId: 'subgrid', featureName: 'Subgrid' },
      ]);

      const changes = await findRecentFeatureChanges(NOW, 100);

      expect(changes).toStrictEqual([
        {
          ...GRID,
          featureId: 'subgrid',
          featureName: 'Subgrid',
          upstreamVersion: '3.41.0',
          changedAt: '2026-10-10T06:00:00.000Z',
        },
        {
          ...GRID,
          upstreamVersion: '3.41.0',
          changedAt: '2026-10-10T06:00:00.000Z',
        },
        {
          ...ANCHOR_POSITIONING,
          upstreamVersion: '3.40.0',
          changedAt: NOW,
        },
      ]);
      await expect(findRecentFeatureChanges(NOW, 2)).resolves.toStrictEqual(
        changes.slice(0, 2),
      );
    });

    it('同期の記録を、新しい順に渡した件数まで返す', async () => {
      const run = { upstreamVersion: '3.40.0', detail: null, durationMs: 10 };
      await recordSyncRun({ ...run, trigger: 'cron', result: 'applied' });
      await recordSyncRun({ ...run, trigger: 'monitor', result: 'noop' });
      await recordSyncRun({ ...run, trigger: 'manual', result: 'db_failed' });

      await expect(findRecentSyncRuns(2)).resolves.toStrictEqual([
        { createdAt: NOW, trigger: 'manual', result: 'db_failed' },
        { createdAt: NOW, trigger: 'monitor', result: 'noop' },
      ]);
    });

    it('警報を、新しい順に渡した件数まで返す', async () => {
      await recordSyncAlert({ title: '1', body: '本文 1', dedupeKey: 'a' });
      await recordSyncAlert({ title: '2', body: '本文 2', dedupeKey: 'b' });
      await recordSyncAlert({ title: '3', body: '本文 3', dedupeKey: 'c' });

      await expect(findRecentSyncAlerts(2)).resolves.toStrictEqual([
        { title: '3', body: '本文 3', createdAt: NOW },
        { title: '2', body: '本文 2', createdAt: NOW },
      ]);
    });
  });

  describe('異常系', () => {
    it('保存されたデータセットが壊れていれば、データ無しとして null を返す', async () => {
      await db.insert(db._schema.browserSupportDatasets).values({
        upstreamVersion: '3.40.0',
        state: 'active',
        data: { ...datasetOf('3.40.0'), schemaVersion: 1 },
      });

      await expect(findActiveDataset()).resolves.toBeNull();
    });

    it('同じ dedupeKey の警報は、初めの 1 件だけを残す', async () => {
      await recordSyncAlert({ title: '初め', body: '本文', dedupeKey: 'a' });
      vi.setSystemTime(new Date('2026-10-10T06:00:00.000Z'));
      await recordSyncAlert({ title: '2 回目', body: '本文', dedupeKey: 'a' });

      await expect(findRecentSyncAlerts(10)).resolves.toStrictEqual([
        { title: '初め', body: '本文', createdAt: NOW },
      ]);
    });
  });

  describe('エッジケース', () => {
    it('取り込む前は、データセットも版も null を返す', async () => {
      await expect(findActiveDataset()).resolves.toBeNull();
      await expect(findActiveDatasetMeta()).resolves.toBeNull();
    });

    it('同じ版をもう一度取り込むと、行を増やさずに置き換える', async () => {
      await applyDataset(datasetOf('3.40.0'), []);
      vi.setSystemTime(new Date('2026-10-10T06:00:00.000Z'));

      await applyDataset({ ...datasetOf('3.40.0'), redirects: {} }, []);

      await expect(storedVersions()).resolves.toStrictEqual([
        { upstreamVersion: '3.40.0', state: 'active' },
      ]);
      await expect(findActiveDataset()).resolves.toMatchObject({
        ingestedAt: '2026-10-10T06:00:00.000Z',
        dataset: { redirects: {} },
      });
    });

    it('重なった同期が同じ版の同じ変化を 2 回書いても、履歴には機能ごとに 1 行だけ残る', async () => {
      await applyDataset(datasetOf('3.39.0'), [GRID]);
      const changes = [ANCHOR_POSITIONING, GRID];
      await applyDataset(datasetOf('3.40.0'), changes);

      await applyDataset(datasetOf('3.40.0'), changes);

      const expected = [
        { featureId: 'grid', upstreamVersion: '3.40.0' },
        { featureId: 'anchor-positioning', upstreamVersion: '3.40.0' },
        { featureId: 'grid', upstreamVersion: '3.39.0' },
      ];
      await expect(findRecentFeatureChanges(NOW, 100)).resolves.toMatchObject(
        expected,
      );

      // 前の同期のあとの強制の再同期には、変化が無い
      await applyDataset(datasetOf('3.40.0'), []);
      await expect(findRecentFeatureChanges(NOW, 100)).resolves.toMatchObject(
        expected,
      );
    });

    it('同じ版をもう一度取り込んでも、変化に挙がらない機能の履歴は消さない', async () => {
      await applyDataset(datasetOf('3.40.0'), [ANCHOR_POSITIONING, GRID]);

      await applyDataset(datasetOf('3.40.0'), [GRID]);

      const changes = await findRecentFeatureChanges(NOW, 100);
      expect(changes.map(({ featureId }) => featureId)).toStrictEqual([
        'grid',
        'anchor-positioning',
      ]);
    });

    it('前の版に戻したら、あとから取り込んだ版ではなく、戻した版を返す', async () => {
      const datasets = db._schema.browserSupportDatasets;
      await applyDataset(datasetOf('3.40.0'), []);
      await applyDataset(datasetOf('3.41.0'), []);

      await db.update(datasets).set({ state: 'superseded' });
      await db
        .update(datasets)
        .set({ state: 'active' })
        .where(eq(datasets.upstreamVersion, '3.40.0'));

      await expect(findActiveDataset()).resolves.toMatchObject({
        upstreamVersion: '3.40.0',
      });
      await expect(findActiveDatasetMeta()).resolves.toMatchObject({
        upstreamVersion: '3.40.0',
      });
    });

    it('取り込むときに 90 日より前の履歴を消し、ちょうど 90 日前の履歴は残す', async () => {
      await db.insert(db._schema.browserSupportFeatureChanges).values([
        {
          ...GRID,
          featureId: 'too-old',
          upstreamVersion: '3.10.0',
          changedAt: '2026-07-11T05:59:59.999Z',
        },
        {
          ...GRID,
          featureId: 'just-kept',
          upstreamVersion: '3.10.0',
          changedAt: '2026-07-11T06:00:00.000Z',
        },
      ]);

      await applyDataset(datasetOf('3.40.0'), []);

      const changes = await findRecentFeatureChanges(LONG_AGO, 100);
      expect(changes.map(({ featureId }) => featureId)).toStrictEqual([
        'just-kept',
      ]);
    });

    it('始まりちょうどの履歴は返し、1 ミリ秒でも前の履歴は返さない', async () => {
      await applyDataset(datasetOf('3.40.0'), [GRID]);

      await expect(findRecentFeatureChanges(NOW, 100)).resolves.toHaveLength(1);
      await expect(
        findRecentFeatureChanges('2026-10-09T06:00:00.001Z', 100),
      ).resolves.toStrictEqual([]);
    });
  });
});
