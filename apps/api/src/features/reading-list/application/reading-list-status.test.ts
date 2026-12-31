import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  countReadingList,
  countSummaryProgress,
} from '../infrastructure/reading-list-repository.ts';
import { getReadingListStatus } from './reading-list-status.ts';

vi.mock('../infrastructure/reading-list-repository.ts', () => ({
  countReadingList: vi.fn(),
  countSummaryProgress: vi.fn(),
}));

const NOW = new Date('2026-10-09T00:00:00.000Z');

describe('getReadingListStatus', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('件数に、要約を選ぶときと同じ90日の窓・本文の短さ・試行の上限で数えた進み具合を足して返す', async () => {
      vi.mocked(countReadingList).mockResolvedValue({
        articles: 300,
        sources: 12,
        latestPublishedAt: '2026-10-08T00:00:00.000Z',
      });
      vi.mocked(countSummaryProgress).mockResolvedValue({
        unsummarized: 5,
        summaryGaveUp: 1,
      });

      await expect(getReadingListStatus()).resolves.toStrictEqual({
        articles: 300,
        sources: 12,
        latestPublishedAt: '2026-10-08T00:00:00.000Z',
        unsummarized: 5,
        summaryGaveUp: 1,
      });
      expect(countSummaryProgress).toHaveBeenCalledWith({
        since: '2026-07-11T00:00:00.000Z',
        minBodyChars: 300,
        maxAttempts: 3,
      });
    });
  });
});
