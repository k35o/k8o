import { describe, expect, it, vi } from 'vitest';

import { recordPushLog } from '../../push-notification/interface/commands.ts';
import { syncReadingList } from '../application/sync-reading-list.ts';
import { runArticleSync } from './sync.ts';

vi.mock('../../push-notification/interface/commands.ts', () => ({
  recordPushLog: vi.fn(),
}));
vi.mock('../application/sync-reading-list.ts', () => ({
  syncReadingList: vi.fn(),
}));

const SUMMARY = {
  newArticles: 2,
  updatedArticles: 0,
  summarizedArticles: 3,
  failedSummaries: 1,
  summaryAborted: false,
  writtenDigests: 2,
  failedDigests: 0,
  digestAborted: false,
  failedSources: [],
};

const NOTIFICATION = {
  title: '10月8日(木)のReadings（3本）',
  body: 'Chrome 158の出荷と、CSSの新しい関数の解説がありました。',
  url: 'https://k8o.me/reading-list#2026-10-08',
  dedupeKey: 'readings:2026-10-08',
};

describe('runArticleSync', () => {
  describe('正常系', () => {
    it('同期の結果を返し、通知を Readings の更新として記録する', async () => {
      vi.mocked(syncReadingList).mockImplementation(async ({ notify }) => {
        await notify(NOTIFICATION);
        return SUMMARY;
      });

      await expect(runArticleSync()).resolves.toStrictEqual(SUMMARY);
      expect(recordPushLog).toHaveBeenCalledExactlyOnceWith({
        kind: 'readings_updated',
        ...NOTIFICATION,
      });
    });
  });
});
