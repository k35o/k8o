import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  insertArticles,
  insertArticleSource,
} from '../../../testing/insert-articles.ts';
import { writeDigest } from '../infrastructure/digest-writer.ts';
import { generateDigests } from './generate-digests.ts';

vi.mock('../infrastructure/digest-writer.ts', () => ({
  writeDigest: vi.fn(),
}));

const NOW = Temporal.Instant.from('2026-11-20T00:00:00.000Z');
const FAR = NOW.epochMilliseconds + 60_000;

const insertDigest = async (
  date: string,
  articleKey: string,
): Promise<void> => {
  await db.insert(db._schema.readingDigests).values({
    date,
    articleKey,
    overview: '前の全体像',
    picks: [],
    topics: [],
  });
};

// 新しい日から
const storedDates = async (): Promise<string[]> =>
  (await db.query.readingDigests.findMany())
    .map(({ date }) => date)
    .toSorted()
    .toReversed();

describe('generateDigests', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(NOW.epochMilliseconds);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(writeDigest).mockImplementation(async (articles) => ({
      kind: 'written',
      digest: {
        overview: '全体像',
        picks: [],
        topics: [
          {
            kind: 'release',
            headline: '話題',
            articleIds: articles.map(({ id }) => id),
          },
        ],
      },
    }));
    await insertArticleSource();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('話題の無い日を、日本時間の日ごとにまとめて作る', async () => {
      await insertArticles([
        { id: 3, publishedAt: '2026-11-18T16:00:00.000Z' },
        { id: 2, publishedAt: '2026-11-18T03:00:00.000Z' },
        { id: 1, publishedAt: '2026-11-18T01:00:00.000Z' },
      ]);

      const result = await generateDigests(NOW, FAR);

      expect(result).toStrictEqual({
        writtenDigests: 2,
        failedDigests: 0,
        digestAborted: false,
      });
      const digests = await db.query.readingDigests.findMany();
      expect(
        digests.toSorted((a, b) => a.date.localeCompare(b.date)),
      ).toMatchObject([
        {
          date: '2026-11-18',
          overview: '全体像',
          picks: [],
          topics: [{ kind: 'release', headline: '話題', articleIds: [2, 1] }],
          articleKey: '1,2',
        },
        {
          date: '2026-11-19',
          overview: '全体像',
          picks: [],
          topics: [{ kind: 'release', headline: '話題', articleIds: [3] }],
          articleKey: '3',
        },
      ]);
    });

    it('書き手には、その日の記事を新しい順に、要約を添えて渡す。要約の無い記事は null にする', async () => {
      await insertArticles([
        { id: 1, publishedAt: '2026-11-19T01:00:00.000Z', summary: '要約1' },
        { id: 2, publishedAt: '2026-11-19T03:00:00.000Z' },
      ]);

      await generateDigests(NOW, FAR);

      expect(writeDigest).toHaveBeenCalledExactlyOnceWith([
        { id: 2, title: '記事2', sourceTitle: 'Example', summary: null },
        { id: 1, title: '記事1', sourceTitle: 'Example', summary: '要約1' },
      ]);
    });

    it('3日前までの日は、記事が増えていたら作り直す', async () => {
      await insertArticles([
        { id: 2, publishedAt: '2026-11-17T03:00:00.000Z' },
        { id: 1, publishedAt: '2026-11-17T01:00:00.000Z' },
      ]);
      await insertDigest('2026-11-17', '1');

      const result = await generateDigests(NOW, FAR);

      expect(result.writtenDigests).toBe(1);
      await expect(db.query.readingDigests.findMany()).resolves.toMatchObject([
        { date: '2026-11-17', overview: '全体像', articleKey: '1,2' },
      ]);
    });
  });

  describe('エッジケース', () => {
    it('日本時間でまだ終わっていない日は作らない', async () => {
      await insertArticles([
        { id: 2, publishedAt: '2026-11-19T16:00:00.000Z' },
        { id: 1, publishedAt: '2026-11-19T14:00:00.000Z' },
      ]);

      const result = await generateDigests(NOW, FAR);

      await expect(storedDates()).resolves.toStrictEqual(['2026-11-19']);
      expect(result.writtenDigests).toBe(1);
    });

    it('記事が同じ日は作り直さない', async () => {
      await insertArticles([
        { id: 1, publishedAt: '2026-11-19T01:00:00.000Z' },
      ]);
      await insertDigest('2026-11-19', '1');

      await generateDigests(NOW, FAR);

      expect(writeDigest).not.toHaveBeenCalled();
    });

    it('4日前から前の日は、記事が増えていても作り直さない', async () => {
      await insertArticles([
        { id: 2, publishedAt: '2026-11-16T03:00:00.000Z' },
        { id: 1, publishedAt: '2026-11-16T01:00:00.000Z' },
      ]);
      await insertDigest('2026-11-16', '1');

      await generateDigests(NOW, FAR);

      expect(writeDigest).not.toHaveBeenCalled();
    });

    it('1 回に作るのは新しい日から 10 日分まで', async () => {
      await insertArticles(
        Array.from({ length: 12 }, (_, index) => ({
          id: 100 - index,
          publishedAt: new Date(
            NOW.epochMilliseconds - index * 86_400_000 - 3_600_000,
          ).toISOString(),
        })),
      );

      const result = await generateDigests(NOW, FAR);

      expect(result.writtenDigests).toBe(10);
      await expect(storedDates()).resolves.toStrictEqual([
        '2026-11-19',
        '2026-11-18',
        '2026-11-17',
        '2026-11-16',
        '2026-11-15',
        '2026-11-14',
        '2026-11-13',
        '2026-11-12',
        '2026-11-11',
        '2026-11-10',
      ]);
    });

    it('締め切りを過ぎたら、残りの日を次の回に回す', async () => {
      await insertArticles([
        { id: 1, publishedAt: '2026-11-19T01:00:00.000Z' },
      ]);

      const result = await generateDigests(NOW, NOW.epochMilliseconds);

      expect(result.writtenDigests).toBe(0);
      expect(writeDigest).not.toHaveBeenCalled();
    });
  });

  describe('異常系', () => {
    beforeEach(async () => {
      await insertArticles([
        { id: 2, publishedAt: '2026-11-18T16:00:00.000Z' },
        { id: 1, publishedAt: '2026-11-18T01:00:00.000Z' },
      ]);
    });

    it('話題の形にならなかった日を飛ばして、次の日を作る', async () => {
      vi.mocked(writeDigest).mockResolvedValueOnce({
        kind: 'failed',
        reason: '生成が終わらなかった',
      });

      const result = await generateDigests(NOW, FAR);

      expect(result).toStrictEqual({
        writtenDigests: 1,
        failedDigests: 1,
        digestAborted: false,
      });
      await expect(storedDates()).resolves.toStrictEqual(['2026-11-18']);
    });

    it('API の呼び出しが投げたら、その回の生成をやめる', async () => {
      vi.mocked(writeDigest).mockRejectedValue(new Error('429'));

      const result = await generateDigests(NOW, FAR);

      expect(result).toStrictEqual({
        writtenDigests: 0,
        failedDigests: 0,
        digestAborted: true,
      });
      expect(writeDigest).toHaveBeenCalledOnce();
    });
  });
});
