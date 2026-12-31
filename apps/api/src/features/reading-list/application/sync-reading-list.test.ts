import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { breakTable } from '../../../testing/break-table.ts';
import {
  insertArticles,
  insertArticleSource,
} from '../../../testing/insert-articles.ts';
import { writeDigest } from '../infrastructure/digest-writer.ts';
import { fetchFeedItems } from '../infrastructure/feed-source.ts';
import { writeSummary } from '../infrastructure/summary-writer.ts';
import { syncReadingList } from './sync-reading-list.ts';

vi.mock('../infrastructure/feed-source.ts', () => ({
  fetchFeedItems: vi.fn(),
}));
vi.mock('../infrastructure/summary-writer.ts', () => ({
  writeSummary: vi.fn(),
}));
vi.mock('../infrastructure/digest-writer.ts', () => ({
  writeDigest: vi.fn(),
}));

const NOW = new Date('2026-10-09T00:00:00.000Z');
const SUMMARY = `${'要'.repeat(100)}。`;

// 前の日の記事。ページの中を指すので、OGP もページの本文も取りに行かない
const YESTERDAY_ITEM = {
  title: 'Chrome 158',
  link: 'https://example.com/changelog#158',
  publishedAt: '2026-10-08T03:00:00.000Z',
  text: 'a'.repeat(300),
};

const DAY_NOTIFICATION = {
  title: '10月8日(木)のReadings（1本）',
  body: 'Chrome 158の出荷がありました。',
  url: 'https://k8o.me/reading-list#2026-10-08',
  dedupeKey: 'readings:2026-10-08',
};

const notify = vi.fn<Parameters<typeof syncReadingList>[0]['notify']>();

const setElapsed = (ms: number): void => {
  vi.setSystemTime(NOW.getTime() + ms);
};

describe('syncReadingList', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(NOW);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(fetchFeedItems).mockResolvedValue([YESTERDAY_ITEM]);
    vi.mocked(writeSummary).mockResolvedValue({
      kind: 'written',
      summary: SUMMARY,
    });
    vi.mocked(writeDigest).mockImplementation(async (articles) => ({
      kind: 'written',
      digest: {
        overview: 'Chrome 158の出荷がありました。',
        picks: [],
        topics: [
          {
            kind: 'release',
            headline: 'Chrome 158 が出た',
            articleIds: articles.map(({ id }) => id),
          },
        ],
      },
    }));
    notify.mockResolvedValue(undefined);
    await insertArticleSource();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('取り込み・要約・まとめの結果をまとめて返し、新しく出した日のまとめを1回通知する', async () => {
      const result = await syncReadingList({ notify });

      expect(result).toStrictEqual({
        newArticles: 1,
        updatedArticles: 0,
        summarizedArticles: 1,
        failedSummaries: 0,
        summaryAborted: false,
        writtenDigests: 1,
        failedDigests: 0,
        digestAborted: false,
        failedSources: [],
      });
      expect(notify).toHaveBeenCalledExactlyOnceWith(DAY_NOTIFICATION);
    });

    it('新しく出した日に記事が無ければ、通知しない', async () => {
      vi.mocked(fetchFeedItems).mockResolvedValue([]);

      await syncReadingList({ notify });

      expect(notify).not.toHaveBeenCalled();
    });

    it('日ごとの話題は、その回で書いた要約を読んで作る', async () => {
      await syncReadingList({ notify });

      expect(writeDigest).toHaveBeenCalledExactlyOnceWith([
        expect.objectContaining({ title: 'Chrome 158', summary: SUMMARY }),
      ]);
    });
  });

  describe('エッジケース', () => {
    it.each([
      { elapsed: 179_999, summarizedArticles: 1 },
      { elapsed: 180_000, summarizedArticles: 0 },
    ])(
      '要約は、同期を始めてから180秒後に締め切る（$elapsed ミリ秒で $summarizedArticles 件）',
      async ({ elapsed, summarizedArticles }) => {
        vi.mocked(fetchFeedItems).mockImplementation(() => {
          setElapsed(elapsed);
          return Promise.resolve([YESTERDAY_ITEM]);
        });

        await expect(syncReadingList({ notify })).resolves.toMatchObject({
          summarizedArticles,
          writtenDigests: 1,
        });
      },
    );

    it.each([
      { elapsed: 224_999, writtenDigests: 1 },
      { elapsed: 225_000, writtenDigests: 0 },
    ])(
      '日ごとの話題は、同期を始めてから225秒後に締め切る（$elapsed ミリ秒で $writtenDigests 日）',
      async ({ elapsed, writtenDigests }) => {
        vi.mocked(writeSummary).mockImplementation(() => {
          setElapsed(elapsed);
          return Promise.resolve({ kind: 'written', summary: SUMMARY });
        });

        await expect(syncReadingList({ notify })).resolves.toMatchObject({
          writtenDigests,
        });
      },
    );
  });

  describe('異常系', () => {
    it('日ごとの話題を生成できなくても、同期の結果を返して通知する', async () => {
      vi.mocked(writeDigest).mockRejectedValue(new Error('429'));

      const result = await syncReadingList({ notify });

      expect(result).toMatchObject({
        newArticles: 1,
        writtenDigests: 0,
        digestAborted: true,
      });
      expect(notify).toHaveBeenCalledExactlyOnceWith({
        ...DAY_NOTIFICATION,
        body: '1本の記事を追加しました。',
      });
    });

    it('まとめの表を読めなければ、通知はせずに、同期の結果を返す', async () => {
      await breakTable(db._schema.readingDigests);

      await expect(syncReadingList({ notify })).resolves.toMatchObject({
        newArticles: 1,
        summarizedArticles: 1,
        writtenDigests: 0,
        digestAborted: true,
      });
      expect(notify).not.toHaveBeenCalled();
    });

    it('取得に失敗したソースがあっても、通知には失敗を入れない', async () => {
      await db.insert(db._schema.articleSources).values({
        id: 2,
        title: 'WebKit',
        url: 'https://webkit.example/feed',
        type: 'feed',
      });
      vi.mocked(fetchFeedItems).mockImplementation((url) =>
        url === 'https://webkit.example/feed'
          ? Promise.reject(new Error('timeout'))
          : Promise.resolve([YESTERDAY_ITEM]),
      );

      const result = await syncReadingList({ notify });

      expect(result.failedSources).toStrictEqual(['WebKit']);
      expect(notify).toHaveBeenCalledExactlyOnceWith(DAY_NOTIFICATION);
    });

    it('通知に失敗しても、同期の結果を返す', async () => {
      notify.mockRejectedValue(new Error('db'));

      await expect(syncReadingList({ notify })).resolves.toMatchObject({
        newArticles: 1,
      });
    });

    it('要約する記事を読めなくても、打ち切りとして返し、通知はする', async () => {
      vi.mocked(fetchFeedItems).mockResolvedValue([]);
      await insertArticles([
        { id: 1, publishedAt: '2026-10-08T03:00:00.000Z' },
      ]);
      // 新しい記事が無い回に、記事を最初に読むのは要約
      vi.spyOn(db.query.articles, 'findMany').mockRejectedValueOnce(
        new Error('db'),
      );

      const result = await syncReadingList({ notify });

      expect(result).toMatchObject({
        summarizedArticles: 0,
        failedSummaries: 0,
        summaryAborted: true,
      });
      expect(notify).toHaveBeenCalledExactlyOnceWith(DAY_NOTIFICATION);
    });
  });
});
