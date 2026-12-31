import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  insertArticles,
  insertArticleSource,
} from '../../../testing/insert-articles.ts';
import { getReadingListStatus } from './reading-list-status.ts';

describe('getReadingListStatus', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-10-09T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('件数に、要約を選ぶときと同じ90日の窓・本文の短さ・試行の上限で数えた進み具合を足して返す', async () => {
      await insertArticleSource();
      await insertArticles([
        { id: 1, publishedAt: '2026-07-11T00:00:00.000Z' },
        { id: 2, publishedAt: '2026-07-10T23:59:59.999Z' },
        {
          id: 3,
          publishedAt: '2026-10-08T00:00:00.000Z',
          body: 'a'.repeat(300),
          summaryAttempts: 3,
        },
        {
          id: 4,
          publishedAt: '2026-10-07T00:00:00.000Z',
          body: 'a'.repeat(299),
        },
        { id: 5, publishedAt: '2026-10-07T00:00:00.000Z', summary: '要約' },
      ]);

      await expect(getReadingListStatus()).resolves.toStrictEqual({
        articles: 5,
        sources: 1,
        latestPublishedAt: '2026-10-08T00:00:00.000Z',
        unsummarized: 2,
        summaryGaveUp: 1,
      });
    });
  });
});
