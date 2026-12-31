import { db } from '@repo/database';
import { eq } from '@repo/database/orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  insertArticles,
  insertArticleSource,
} from '../../../testing/insert-articles.ts';
import { writeSummary } from '../infrastructure/summary-writer.ts';
import { summarizeArticles } from './summarize-articles.ts';

vi.mock('../infrastructure/summary-writer.ts', () => ({
  writeSummary: vi.fn(),
}));

const NOW = new Date('2026-10-09T00:00:00.000Z');
const LATER = NOW.getTime() + 60_000;
const BODY = 'a'.repeat(300);
const SUMMARY = `${'要'.repeat(100)}。`;

// id の小さい記事ほど新しくする
const insertTargets = async (summaryAttempts: number[]): Promise<void> => {
  await insertArticles(
    summaryAttempts.map((attempts, i) => ({
      id: i + 1,
      publishedAt: new Date(NOW.getTime() - (i + 1) * 60_000).toISOString(),
      body: BODY,
      summaryAttempts: attempts,
    })),
  );
};

const storedArticles = async (): Promise<
  Array<{ id: number; summary: string | null; summaryAttempts: number }>
> =>
  db.query.articles.findMany({
    columns: { id: true, summary: true, summaryAttempts: true },
    orderBy: ({ id }) => id,
  });

const failNextUpdate = (): void => {
  vi.spyOn(db, 'update').mockImplementationOnce(() => {
    throw new Error('db');
  });
};

describe('summarizeArticles', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(NOW);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(writeSummary).mockResolvedValue({
      kind: 'written',
      summary: SUMMARY,
    });
    await insertArticleSource();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('要約して保存し、試行を 1 回消費する', async () => {
      await insertTargets([2]);

      const result = await summarizeArticles(LATER);

      expect(result).toStrictEqual({
        summarizedArticles: 1,
        failedSummaries: 0,
        summaryAborted: false,
      });
      await expect(storedArticles()).resolves.toStrictEqual([
        { id: 1, summary: SUMMARY, summaryAttempts: 3 },
      ]);
    });

    it('生成を始める前に、試行を予約しておく', async () => {
      await insertTargets([0]);
      let attemptsWhileWriting: number | undefined;
      vi.mocked(writeSummary).mockImplementation(async () => {
        attemptsWhileWriting = (await storedArticles())[0]?.summaryAttempts;
        return { kind: 'written', summary: SUMMARY };
      });

      await summarizeArticles(LATER);

      expect(attemptsWhileWriting).toBe(1);
    });

    it('90日より前の記事・本文が300字に満たない記事・3回試した記事は選ばない', async () => {
      await insertArticles([
        { id: 1, publishedAt: '2026-07-11T00:00:00.000Z', body: BODY },
        { id: 2, publishedAt: '2026-07-10T23:59:59.999Z', body: BODY },
        {
          id: 3,
          publishedAt: '2026-10-08T00:00:00.000Z',
          body: 'a'.repeat(299),
        },
        {
          id: 4,
          publishedAt: '2026-10-08T00:00:00.000Z',
          body: BODY,
          summaryAttempts: 3,
        },
      ]);

      await summarizeArticles(LATER);

      await expect(storedArticles()).resolves.toStrictEqual([
        { id: 1, summary: SUMMARY, summaryAttempts: 1 },
        { id: 2, summary: null, summaryAttempts: 0 },
        { id: 3, summary: null, summaryAttempts: 0 },
        { id: 4, summary: null, summaryAttempts: 3 },
      ]);
    });

    it('1 回に要約するのは、新しい記事から 60 件まで', async () => {
      await insertTargets(Array.from({ length: 61 }, () => 0));

      const result = await summarizeArticles(LATER);

      expect(result.summarizedArticles).toBe(60);
      expect((await storedArticles()).at(-1)).toStrictEqual({
        id: 61,
        summary: null,
        summaryAttempts: 0,
      });
    });
  });

  describe('異常系', () => {
    it('記事ごとの失敗は試行を消費したまま次の記事へ進む', async () => {
      await insertTargets([0, 0]);
      vi.mocked(writeSummary).mockResolvedValueOnce({
        kind: 'failed',
        reason: '拒否された',
      });

      const result = await summarizeArticles(LATER);

      expect(result).toStrictEqual({
        summarizedArticles: 1,
        failedSummaries: 1,
        summaryAborted: false,
      });
      await expect(storedArticles()).resolves.toStrictEqual([
        { id: 1, summary: null, summaryAttempts: 1 },
        { id: 2, summary: SUMMARY, summaryAttempts: 1 },
      ]);
    });

    it('例外が出たら、同時に予約していた記事の試行をすべて戻し、残りは生成せずに打ち切る', async () => {
      await insertTargets([1, 0, 2, 0, 0]);
      vi.mocked(writeSummary).mockRejectedValue(new Error('401'));

      const result = await summarizeArticles(LATER);

      expect(result).toStrictEqual({
        summarizedArticles: 0,
        failedSummaries: 0,
        summaryAborted: true,
      });
      expect(writeSummary).toHaveBeenCalledTimes(4);
      await expect(storedArticles()).resolves.toStrictEqual([
        { id: 1, summary: null, summaryAttempts: 1 },
        { id: 2, summary: null, summaryAttempts: 0 },
        { id: 3, summary: null, summaryAttempts: 2 },
        { id: 4, summary: null, summaryAttempts: 0 },
        { id: 5, summary: null, summaryAttempts: 0 },
      ]);
    });

    it('予約が DB の障害で失敗したら、生成せずに打ち切る', async () => {
      await insertTargets([0]);
      failNextUpdate();

      const result = await summarizeArticles(LATER);

      expect(writeSummary).not.toHaveBeenCalled();
      expect(result.summaryAborted).toBe(true);
    });

    it('保存に失敗したら試行を戻して打ち切る', async () => {
      await insertTargets([0]);
      vi.mocked(writeSummary).mockImplementation(() => {
        failNextUpdate();
        return Promise.resolve({ kind: 'written', summary: SUMMARY });
      });

      const result = await summarizeArticles(LATER);

      expect(result.summaryAborted).toBe(true);
      await expect(storedArticles()).resolves.toStrictEqual([
        { id: 1, summary: null, summaryAttempts: 0 },
      ]);
    });

    it('試行を戻すのにも失敗したら、ログに残して打ち切りの結果を返す', async () => {
      await insertTargets([0]);
      vi.mocked(writeSummary).mockImplementation(() => {
        failNextUpdate();
        return Promise.reject(new Error('401'));
      });

      const result = await summarizeArticles(LATER);

      expect(result.summaryAborted).toBe(true);
      expect(console.error).toHaveBeenCalledWith(
        '記事 1 の試行を戻せませんでした:',
        expect.any(Error),
      );
    });
  });

  describe('エッジケース', () => {
    it('同じ回が二重に起動しても、1 つの記事は 1 回だけ生成する', async () => {
      await insertTargets([0]);

      const results = await Promise.all([
        summarizeArticles(LATER),
        summarizeArticles(LATER),
      ]);

      expect(writeSummary).toHaveBeenCalledOnce();
      expect(
        results.map(({ summarizedArticles }) => summarizedArticles),
      ).toStrictEqual([1, 0]);
    });

    it('ほかの実行が先に保存していたら、上書きせず、要約した数に数えない', async () => {
      await insertTargets([0]);
      vi.mocked(writeSummary).mockImplementation(async () => {
        await db
          .update(db._schema.articles)
          .set({ summary: '先に保存した要約' })
          .where(eq(db._schema.articles.id, 1));
        return { kind: 'written', summary: SUMMARY };
      });

      const result = await summarizeArticles(LATER);

      expect(result.summarizedArticles).toBe(0);
      await expect(storedArticles()).resolves.toMatchObject([
        { summary: '先に保存した要約' },
      ]);
    });

    it('処理の途中で締め切りを過ぎたら、それ以降の記事は予約しない', async () => {
      await insertTargets(Array.from({ length: 8 }, () => 0));
      vi.mocked(writeSummary).mockImplementation(() => {
        vi.setSystemTime(LATER);
        return Promise.resolve({ kind: 'written', summary: SUMMARY });
      });

      await summarizeArticles(LATER);

      // 締め切りの前に予約できたのは、同時に動いていた4件だけ
      expect(
        (await storedArticles()).map(({ summaryAttempts }) => summaryAttempts),
      ).toStrictEqual([1, 1, 1, 1, 0, 0, 0, 0]);
    });

    it('締め切りを過ぎていたら予約せずに翌日へ回す', async () => {
      await insertTargets([0]);

      const result = await summarizeArticles(NOW.getTime());

      expect(result.summarizedArticles).toBe(0);
      await expect(storedArticles()).resolves.toStrictEqual([
        { id: 1, summary: null, summaryAttempts: 0 },
      ]);
    });

    it('対象が無ければ何もしない', async () => {
      const result = await summarizeArticles(LATER);

      expect(result).toStrictEqual({
        summarizedArticles: 0,
        failedSummaries: 0,
        summaryAborted: false,
      });
    });
  });
});
