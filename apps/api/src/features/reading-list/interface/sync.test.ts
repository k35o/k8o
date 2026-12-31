import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  insertArticles,
  insertArticleSource,
} from '../../../testing/insert-articles.ts';
import { fetchFeedItems } from '../infrastructure/feed-source.ts';
import { runArticleSync } from './sync.ts';

vi.mock('../infrastructure/feed-source.ts', () => ({
  fetchFeedItems: vi.fn(),
}));

describe('runArticleSync', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-10-09T00:00:00.000Z'));
    vi.mocked(fetchFeedItems).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('同期の結果を返し、通知を Readings の更新として記録する', async () => {
      await insertArticleSource();
      // 要約もまとめも済んでいるので、この回は通知だけをする
      await insertArticles([
        { id: 1, publishedAt: '2026-10-08T03:00:00.000Z', summary: '要約' },
      ]);
      await db.insert(db._schema.readingDigests).values({
        date: '2026-10-08',
        overview: 'Chrome 158の出荷がありました。',
        picks: [],
        topics: [],
        articleKey: '1',
      });

      const result = await runArticleSync();

      expect(result).toStrictEqual({
        newArticles: 0,
        updatedArticles: 0,
        summarizedArticles: 0,
        failedSummaries: 0,
        summaryAborted: false,
        writtenDigests: 0,
        failedDigests: 0,
        digestAborted: false,
        failedSources: [],
      });
      await expect(db.query.pushLogs.findMany()).resolves.toMatchObject([
        {
          kind: 'readings_updated',
          title: '10月8日(木)のReadings（1本）',
          body: 'Chrome 158の出荷がありました。',
          url: 'https://k8o.me/reading-list#2026-10-08',
          dedupeKey: 'readings:2026-10-08',
        },
      ]);
    });
  });
});
