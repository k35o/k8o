import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { sendPushNotification } from '../../push-notification/interface/commands.ts';
import { generateDigests } from '../application/generate-digests.ts';
import type { ReadingDay } from '../application/reading-days.ts';
import { getNewlyPublishedReadingDay } from '../application/reading-list.ts';
import { summarizeArticles } from '../application/summarize-articles.ts';
import { syncArticles } from '../application/sync-articles.ts';
import { runArticleSync } from './sync.ts';

vi.mock('../../push-notification/interface/commands.ts', () => ({
  sendPushNotification: vi.fn(),
}));
vi.mock('../application/generate-digests.ts', () => ({
  generateDigests: vi.fn(),
}));
vi.mock('../application/reading-list.ts', () => ({
  getNewlyPublishedReadingDay: vi.fn(),
}));
vi.mock('../application/summarize-articles.ts', () => ({
  summarizeArticles: vi.fn(),
}));
vi.mock('../application/sync-articles.ts', () => ({
  syncArticles: vi.fn(),
}));

const NOW = Temporal.Instant.from('2026-10-09T00:00:00.000Z');

const day: ReadingDay = {
  date: '2026-10-08',
  articleCount: 3,
  overview: 'Chrome 158の出荷と、CSSの新しい関数の解説がありました。',
  picks: [],
  topics: [],
  remainingArticles: [],
};

const dayNotification = {
  kind: 'readings_updated',
  title: '10月8日(木)のReadings（3本）',
  body: 'Chrome 158の出荷と、CSSの新しい関数の解説がありました。',
  url: 'https://k8o.me/reading-list#2026-10-08',
  dedupeKey: 'readings:2026-10-08',
};

describe('runArticleSync', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW.epochMilliseconds);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(syncArticles).mockResolvedValue({
      newArticles: 2,
      updatedArticles: 0,
      failedSources: [],
    });
    vi.mocked(summarizeArticles).mockResolvedValue({
      summarizedArticles: 3,
      failedSummaries: 1,
      summaryAborted: false,
    });
    vi.mocked(generateDigests).mockResolvedValue({
      writtenDigests: 2,
      failedDigests: 0,
      digestAborted: false,
    });
    vi.mocked(getNewlyPublishedReadingDay).mockResolvedValue(day);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('取り込み・要約・まとめの結果をまとめて返し、通知を1回送る', async () => {
      const result = await runArticleSync();

      expect(result).toStrictEqual({
        newArticles: 2,
        updatedArticles: 0,
        summarizedArticles: 3,
        failedSummaries: 1,
        summaryAborted: false,
        writtenDigests: 2,
        failedDigests: 0,
        digestAborted: false,
        failedSources: [],
      });
      expect(sendPushNotification).toHaveBeenCalledOnce();
    });

    it('同期の回で新しく出した日のまとめを通知する', async () => {
      await runArticleSync();

      expect(getNewlyPublishedReadingDay).toHaveBeenCalledWith(NOW);
      expect(sendPushNotification).toHaveBeenCalledExactlyOnceWith(
        dayNotification,
      );
    });

    it('新しく出した日に記事が無ければ、通知しない', async () => {
      vi.mocked(getNewlyPublishedReadingDay).mockResolvedValue(null);

      await runArticleSync();

      expect(sendPushNotification).not.toHaveBeenCalled();
    });

    it('要約の締め切りは、同期を始めてから180秒後にする', async () => {
      await runArticleSync();

      expect(summarizeArticles).toHaveBeenCalledWith(
        NOW.epochMilliseconds + 180_000,
      );
    });

    it('日ごとの話題は要約のあとに作り、締め切りは同期を始めてから225秒後にする', async () => {
      await runArticleSync();

      expect(generateDigests).toHaveBeenCalledWith(
        NOW,
        NOW.epochMilliseconds + 225_000,
      );
      expect(
        vi.mocked(summarizeArticles).mock.invocationCallOrder[0],
      ).toBeLessThan(
        Number(vi.mocked(generateDigests).mock.invocationCallOrder[0]),
      );
    });
  });

  describe('異常系', () => {
    it('日ごとの話題の生成が投げても、同期の結果を返して通知を送る', async () => {
      vi.mocked(generateDigests).mockRejectedValue(new Error('db'));

      const result = await runArticleSync();

      expect(result).toMatchObject({
        newArticles: 2,
        writtenDigests: 0,
        digestAborted: true,
      });
      expect(sendPushNotification).toHaveBeenCalledOnce();
    });

    it('取得に失敗したソースがあっても、通知には失敗を入れない', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.mocked(syncArticles).mockResolvedValue({
        newArticles: 2,
        updatedArticles: 1,
        failedSources: ['web.dev', 'WebKit'],
      });

      const result = await runArticleSync();

      expect(result.failedSources).toStrictEqual(['web.dev', 'WebKit']);
      expect(sendPushNotification).toHaveBeenCalledExactlyOnceWith(
        dayNotification,
      );
    });

    it('通知する日を読めなくても、同期の結果を返す', async () => {
      vi.mocked(getNewlyPublishedReadingDay).mockRejectedValue(new Error('db'));

      await expect(runArticleSync()).resolves.toMatchObject({ newArticles: 2 });
      expect(sendPushNotification).not.toHaveBeenCalled();
    });

    it('通知の送信に失敗しても、同期の結果を返す', async () => {
      vi.mocked(sendPushNotification).mockRejectedValue(new Error('push'));

      await expect(runArticleSync()).resolves.toMatchObject({ newArticles: 2 });
    });

    it('要約が例外で失敗しても、打ち切りとして返し、通知は行う', async () => {
      vi.mocked(summarizeArticles).mockRejectedValue(new Error('db'));

      const result = await runArticleSync();

      expect(result).toMatchObject({
        summarizedArticles: 0,
        failedSummaries: 0,
        summaryAborted: true,
      });
      expect(sendPushNotification).toHaveBeenCalledOnce();
    });
  });
});
