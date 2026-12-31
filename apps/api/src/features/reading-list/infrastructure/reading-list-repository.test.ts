import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  countReadingList,
  countSummaryProgress,
  findArticleSources,
  findArticleSummaries,
  findArticleTitlesByUrls,
  findRecentArticles,
  findSummaryTargets,
  insertArticlesIgnoringDuplicates,
  releaseSummaryAttempt,
  reserveSummaryAttempt,
  saveArticleSummary,
  updateArticleTitles,
} from './reading-list-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

type ArticleRow = typeof db._schema.articles.$inferSelect;

const SINCE = '2026-09-04T00:00:00.000Z';
const BEFORE_SINCE = '2026-09-03T23:59:59.999Z';

const insertArticle = async (row: Partial<ArticleRow> = {}): Promise<void> => {
  await db.insert(db._schema.articles).values({
    articleSourceId: 1,
    title: '記事',
    url: `https://example.com/${row.id ?? 1}`,
    publishedAt: '2026-10-01T00:00:00.000Z',
    ...row,
  });
};

const findArticle = async (id: number): Promise<ArticleRow | undefined> =>
  (await db.query.articles.findMany()).find((article) => article.id === id);

describe('reading-list-repository', () => {
  beforeEach(async () => {
    await db.delete(db._schema.articles);
    await db.delete(db._schema.articleSources);
    await db.insert(db._schema.articleSources).values([
      {
        id: 2,
        title: 'Chrome',
        url: 'https://chrome.example/releases.json',
        type: 'browser-releases',
        createdAt: '2026-01-02T00:00:00.000Z',
      },
      {
        id: 1,
        title: 'Example',
        url: 'https://example.com/feed',
        type: 'feed',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('ソースを id の順に返す', async () => {
      await expect(findArticleSources()).resolves.toStrictEqual([
        {
          id: 1,
          title: 'Example',
          url: 'https://example.com/feed',
          type: 'feed',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 2,
          title: 'Chrome',
          url: 'https://chrome.example/releases.json',
          type: 'browser-releases',
          createdAt: '2026-01-02T00:00:00.000Z',
        },
      ]);
    });

    it('記事に出どころの名前を添えて、新しい順に返す', async () => {
      await insertArticle({ id: 1, publishedAt: '2026-10-01T00:00:00.000Z' });
      await insertArticle({
        id: 2,
        articleSourceId: 2,
        title: 'Chrome 158',
        publishedAt: '2026-10-03T00:00:00.000Z',
        imageUrl: 'https://example.com/2.png',
      });
      await insertArticle({ id: 3, publishedAt: '2026-10-02T00:00:00.000Z' });

      const articles = await findRecentArticles(SINCE);

      expect(articles.map(({ id }) => id)).toStrictEqual([2, 3, 1]);
      expect(articles[0]).toStrictEqual({
        id: 2,
        title: 'Chrome 158',
        url: 'https://example.com/2',
        publishedAt: '2026-10-03T00:00:00.000Z',
        imageUrl: 'https://example.com/2.png',
        sourceTitle: 'Chrome',
      });
    });

    it('要約の無い記事は元の記事の説明で代え、どちらも無い記事は返さない', async () => {
      await insertArticle({
        id: 1,
        publishedAt: '2026-10-03T00:00:00.000Z',
        summary: '要約',
        description: '説明 1',
      });
      await insertArticle({
        id: 2,
        publishedAt: '2026-10-02T00:00:00.000Z',
        description: '説明 2',
      });
      await insertArticle({ id: 3 });

      await expect(findArticleSummaries(SINCE)).resolves.toStrictEqual([
        { id: 1, summary: '要約' },
        { id: 2, summary: '説明 2' },
      ]);
    });

    it('渡した URL の記事の題だけを返す', async () => {
      await insertArticle({ id: 1, title: '1 本目' });
      await insertArticle({ id: 2, title: '2 本目' });

      await expect(
        findArticleTitlesByUrls([
          'https://example.com/2',
          'https://example.com/9',
        ]),
      ).resolves.toStrictEqual([
        { url: 'https://example.com/2', title: '2 本目' },
      ]);
    });

    it('渡した URL の記事の題だけを変え、更新した時刻を残す', async () => {
      await insertArticle({ id: 1, title: '前の題' });
      await insertArticle({ id: 2, title: '別の記事' });
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2030-01-01T00:00:00.000Z'));

      await updateArticleTitles([
        { url: 'https://example.com/1', title: '新しい題' },
      ]);

      await expect(findArticle(1)).resolves.toMatchObject({
        title: '新しい題',
        updatedAt: '2030-01-01T00:00:00.000Z',
      });
      await expect(findArticle(2)).resolves.toMatchObject({
        title: '別の記事',
      });
    });

    it('まだ要約の無い記事から、本文を持たないものと、本文が 300 字以上のものを、新しい順に選ぶ', async () => {
      await insertArticle({ id: 1, publishedAt: '2026-10-01T00:00:00.000Z' });
      await insertArticle({
        id: 2,
        publishedAt: '2026-10-02T00:00:00.000Z',
        body: 'あ'.repeat(300),
        summaryAttempts: 2,
      });
      await insertArticle({ id: 3, body: 'あ'.repeat(299) });
      await insertArticle({ id: 4, summary: '要約' });

      await expect(
        findSummaryTargets({
          since: SINCE,
          minBodyChars: 300,
          maxAttempts: 3,
          limit: 60,
        }),
      ).resolves.toStrictEqual([
        {
          id: 2,
          url: 'https://example.com/2',
          title: '記事',
          body: 'あ'.repeat(300),
          summaryAttempts: 2,
        },
        {
          id: 1,
          url: 'https://example.com/1',
          title: '記事',
          body: null,
          summaryAttempts: 0,
        },
      ]);
    });

    it('試行を予約すると、その記事の回数だけが 1 増える', async () => {
      await insertArticle({ id: 1, summaryAttempts: 2 });
      await insertArticle({ id: 2, summaryAttempts: 2 });

      await expect(reserveSummaryAttempt(1, 2)).resolves.toBe(true);

      await expect(findArticle(1)).resolves.toMatchObject({
        summaryAttempts: 3,
      });
      await expect(findArticle(2)).resolves.toMatchObject({
        summaryAttempts: 2,
      });
    });

    it('予約を戻すと、その記事の回数だけが読んだ時点の値に戻る', async () => {
      await insertArticle({ id: 1, summaryAttempts: 3 });
      await insertArticle({ id: 2, summaryAttempts: 3 });

      await releaseSummaryAttempt(1, 2);

      await expect(findArticle(1)).resolves.toMatchObject({
        summaryAttempts: 2,
      });
      await expect(findArticle(2)).resolves.toMatchObject({
        summaryAttempts: 3,
      });
    });

    it('要約を、渡した記事にだけ保存する', async () => {
      await insertArticle({ id: 1 });
      await insertArticle({ id: 2 });

      await expect(saveArticleSummary(1, '要約')).resolves.toBe(true);

      await expect(findArticle(1)).resolves.toMatchObject({ summary: '要約' });
      await expect(findArticle(2)).resolves.toMatchObject({ summary: null });
    });

    it('要約の対象と同じ記事を未要約として数え、そのうち試行の上限に達したものをあきらめた数にする', async () => {
      await insertArticle({ id: 1, summaryAttempts: 2 });
      await insertArticle({ id: 2, summaryAttempts: 3 });
      await insertArticle({
        id: 3,
        body: 'あ'.repeat(300),
        summaryAttempts: 4,
      });
      await insertArticle({
        id: 4,
        body: 'あ'.repeat(299),
        summaryAttempts: 3,
      });
      await insertArticle({ id: 5, summary: '要約', summaryAttempts: 3 });
      await insertArticle({
        id: 6,
        publishedAt: BEFORE_SINCE,
        summaryAttempts: 3,
      });

      await expect(
        countSummaryProgress({
          since: SINCE,
          minBodyChars: 300,
          maxAttempts: 3,
        }),
      ).resolves.toStrictEqual({
        unsummarized: 3,
        summaryGaveUp: 2,
      });
    });

    it('記事とソースを数え、いちばん新しい記事の日時を添えて返す', async () => {
      await insertArticle({ id: 1, publishedAt: '2026-09-01T00:00:00.000Z' });
      await insertArticle({ id: 2, publishedAt: '2026-09-03T00:00:00.000Z' });
      await insertArticle({ id: 3, publishedAt: '2026-09-02T00:00:00.000Z' });

      await expect(countReadingList()).resolves.toStrictEqual({
        articles: 3,
        sources: 2,
        latestPublishedAt: '2026-09-03T00:00:00.000Z',
      });
    });
  });

  describe('異常系', () => {
    it('保存済みの URL の記事は、同じ回が二重に走っても、初めの行を残して追加しない', async () => {
      const row = {
        articleSourceId: 1,
        title: '初めの題',
        url: 'https://example.com/a',
        publishedAt: '2026-10-01T00:00:00.000Z',
        imageUrl: null,
        description: null,
        body: null,
      };
      await insertArticlesIgnoringDuplicates([row]);

      await insertArticlesIgnoringDuplicates([
        { ...row, title: '2 回目の題' },
        { ...row, title: '新しい記事', url: 'https://example.com/b' },
      ]);

      const articles = await db.query.articles.findMany();
      expect(articles.map(({ title, url }) => ({ title, url }))).toStrictEqual([
        { title: '初めの題', url: 'https://example.com/a' },
        { title: '新しい記事', url: 'https://example.com/b' },
      ]);
    });

    it('ほかの実行が先に予約していたら、同じ値を読んだ予約は false になり、回数も増えない', async () => {
      await insertArticle({ id: 1 });
      await reserveSummaryAttempt(1, 0);

      await expect(reserveSummaryAttempt(1, 0)).resolves.toBe(false);

      await expect(findArticle(1)).resolves.toMatchObject({
        summaryAttempts: 1,
      });
    });

    it('要約のある記事は予約できない', async () => {
      await insertArticle({ id: 1, summary: '要約' });

      await expect(reserveSummaryAttempt(1, 0)).resolves.toBe(false);
    });

    it('予約のあとにほかの実行が回数を進めていたら、戻さない', async () => {
      await insertArticle({ id: 1, summaryAttempts: 2 });

      await releaseSummaryAttempt(1, 0);

      await expect(findArticle(1)).resolves.toMatchObject({
        summaryAttempts: 2,
      });
    });

    it('ほかの実行が先に保存していたら、false を返し、先の要約を残す', async () => {
      await insertArticle({ id: 1 });
      await saveArticleSummary(1, '先の要約');

      await expect(saveArticleSummary(1, '後の要約')).resolves.toBe(false);

      await expect(findArticle(1)).resolves.toMatchObject({
        summary: '先の要約',
      });
    });
  });

  describe('エッジケース', () => {
    it('記事もソースも無ければ、数は 0、日時は null にする', async () => {
      await db.delete(db._schema.articleSources);

      await expect(countReadingList()).resolves.toStrictEqual({
        articles: 0,
        sources: 0,
        latestPublishedAt: null,
      });
    });

    it('始まりちょうどの記事は入れ、1 ミリ秒でも前の記事は入れない', async () => {
      await insertArticle({ id: 1, publishedAt: SINCE, description: '説明' });
      await insertArticle({
        id: 2,
        publishedAt: BEFORE_SINCE,
        description: '説明',
      });

      await expect(findRecentArticles(SINCE)).resolves.toMatchObject([
        { id: 1 },
      ]);
      await expect(findArticleSummaries(SINCE)).resolves.toStrictEqual([
        { id: 1, summary: '説明' },
      ]);
      await expect(
        findSummaryTargets({
          since: SINCE,
          minBodyChars: 300,
          maxAttempts: 3,
          limit: 60,
        }),
      ).resolves.toMatchObject([{ id: 1 }]);
    });

    it('試行の上限に達した記事は要約の対象にせず、残りから渡した件数までを選ぶ', async () => {
      await insertArticle({
        id: 1,
        publishedAt: '2026-10-04T00:00:00.000Z',
        summaryAttempts: 3,
      });
      await insertArticle({ id: 2, publishedAt: '2026-10-03T00:00:00.000Z' });
      await insertArticle({ id: 3, publishedAt: '2026-10-02T00:00:00.000Z' });
      await insertArticle({ id: 4, publishedAt: '2026-10-01T00:00:00.000Z' });

      await expect(
        findSummaryTargets({
          since: SINCE,
          minBodyChars: 300,
          maxAttempts: 3,
          limit: 2,
        }),
      ).resolves.toMatchObject([{ id: 2 }, { id: 3 }]);
    });
  });
});
