import { db } from '@repo/database';
import { describe, expect, it, vi } from 'vitest';

import {
  countSummaryProgress,
  findArticleSummaries,
  findRecentArticles,
  findSummaryTargets,
  insertArticlesIgnoringDuplicates,
  releaseSummaryAttempt,
  reserveSummaryAttempt,
  saveArticleSummary,
} from './reading-list-repository.ts';

vi.mock('@repo/database', () => ({
  db: {
    insert: vi.fn(),
    update: vi.fn(),
    select: vi.fn(),
    query: { articles: { findMany: vi.fn() } },
    _schema: {
      articles: {
        id: 'articles.id',
        publishedAt: 'articles.published_at',
        url: 'articles.url',
        body: 'articles.body',
        summary: 'articles.summary',
        summaryAttempts: 'articles.summary_attempts',
      },
    },
  },
}));

vi.mock('@repo/database/orm', () => ({
  and: (...conditions: unknown[]) => ({ and: conditions }),
  or: (...conditions: unknown[]) => ({ or: conditions }),
  eq: (column: unknown, value: unknown) => ({ eq: [column, value] }),
  gte: (column: unknown, value: unknown) => ({ gte: [column, value] }),
  lt: (column: unknown, value: unknown) => ({ lt: [column, value] }),
  isNull: (column: unknown) => ({ isNull: column }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    sql: String.raw({ raw: strings }, ...values),
  }),
  count: () => 'count',
}));

const mockUpdate = (rowsAffected = 1) => {
  const where = vi.fn().mockResolvedValue({ rowsAffected });
  const set = vi.fn().mockReturnValue({ where });
  vi.mocked(db.update).mockReturnValue({ set } as never);
  return { set, where };
};

describe('findRecentArticles', () => {
  it('記事にソースの名前を添えて返す', async () => {
    vi.mocked(db.query.articles.findMany).mockResolvedValue([
      {
        id: 1,
        title: '記事',
        url: 'https://example.com/a',
        publishedAt: '2026-11-19T00:00:00.000Z',
        imageUrl: null,
        articleSource: { title: 'Example' },
      },
    ] as never);

    await expect(
      findRecentArticles('2026-08-21T00:00:00.000Z'),
    ).resolves.toStrictEqual([
      {
        id: 1,
        title: '記事',
        url: 'https://example.com/a',
        publishedAt: '2026-11-19T00:00:00.000Z',
        imageUrl: null,
        sourceTitle: 'Example',
      },
    ]);
  });
});

describe('findArticleSummaries', () => {
  it('要約の無い記事は元の記事の説明で代え、どちらも無い記事は返さない', async () => {
    vi.mocked(db.query.articles.findMany).mockResolvedValue([
      { id: 1, description: '説明', summary: '要約' },
      { id: 2, description: '説明', summary: null },
      { id: 3, description: null, summary: null },
    ] as never);

    await expect(
      findArticleSummaries('2026-08-21T00:00:00.000Z'),
    ).resolves.toStrictEqual([
      { id: 1, summary: '要約' },
      { id: 2, summary: '説明' },
    ]);
  });
});

describe('insertArticlesIgnoringDuplicates', () => {
  it('URL重複をonConflictDoNothingで握り、cronの二重起動でも冪等に挿入する', async () => {
    const onConflictDoNothing = vi.fn();
    const values = vi.fn().mockReturnValue({ onConflictDoNothing });
    vi.mocked(db.insert).mockReturnValue({ values } as never);

    const row = {
      articleSourceId: 1,
      title: '記事',
      url: 'https://example.com/a',
      publishedAt: '2026-01-01T00:00:00.000Z',
      imageUrl: null,
      description: null,
      body: null,
    };
    await insertArticlesIgnoringDuplicates([row]);

    expect(db.insert).toHaveBeenCalledWith(db._schema.articles);
    expect(values).toHaveBeenCalledWith([row]);
    expect(onConflictDoNothing).toHaveBeenCalledWith({
      target: db._schema.articles.url,
    });
  });
});

const SINCE = '2026-09-04T00:00:00.000Z';

const UNSUMMARIZED_TARGET = {
  and: [
    { isNull: 'articles.summary' },
    { gte: ['articles.published_at', SINCE] },
    {
      or: [
        { isNull: 'articles.body' },
        { gte: [{ sql: 'length(articles.body)' }, 300] },
      ],
    },
  ],
};

describe('findSummaryTargets', () => {
  it('直近の未要約の記事のうち、本文の無い記事と本文が300字以上の記事から、試行の残るものを選ぶ', async () => {
    vi.mocked(db.query.articles.findMany).mockResolvedValue([]);

    await findSummaryTargets(SINCE, 3, 60);

    expect(db.query.articles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          and: [UNSUMMARIZED_TARGET, { lt: ['articles.summary_attempts', 3] }],
        },
        limit: 60,
      }),
    );
  });
});

describe('countSummaryProgress', () => {
  it('要約の対象と同じ記事を未要約として数え、そのうち試行の上限に達したものをあきらめた数とする', async () => {
    const where = vi
      .fn()
      .mockResolvedValueOnce([{ value: 6 }])
      .mockResolvedValueOnce([{ value: 2 }]);
    vi.mocked(db.select).mockReturnValue({
      from: () => ({ where }),
    } as never);

    const progress = await countSummaryProgress(SINCE, 3);

    expect(progress).toStrictEqual({ unsummarized: 6, summaryGaveUp: 2 });
    expect(where).toHaveBeenNthCalledWith(1, UNSUMMARIZED_TARGET);
    expect(where).toHaveBeenNthCalledWith(2, {
      and: [UNSUMMARIZED_TARGET, { gte: ['articles.summary_attempts', 3] }],
    });
  });
});

describe('reserveSummaryAttempt', () => {
  describe('正常系', () => {
    it('読んだ試行回数と一致する未要約の記事だけを1増やす', async () => {
      const { set, where } = mockUpdate();

      const reserved = await reserveSummaryAttempt(1, 2);

      expect(reserved).toBe(true);
      expect(set).toHaveBeenCalledWith({ summaryAttempts: 3 });
      expect(where).toHaveBeenCalledWith({
        and: [
          { eq: ['articles.id', 1] },
          { isNull: 'articles.summary' },
          { eq: ['articles.summary_attempts', 2] },
        ],
      });
    });
  });

  describe('エッジケース', () => {
    it('ほかの実行が先に増やしていたら予約できない', async () => {
      mockUpdate(0);

      await expect(reserveSummaryAttempt(1, 2)).resolves.toBe(false);
    });
  });
});

describe('releaseSummaryAttempt', () => {
  it('予約した値のままのときだけ、読んだ試行回数に戻す', async () => {
    const { set, where } = mockUpdate();

    await releaseSummaryAttempt(1, 2);

    expect(set).toHaveBeenCalledWith({ summaryAttempts: 2 });
    expect(where).toHaveBeenCalledWith({
      and: [
        { eq: ['articles.id', 1] },
        { eq: ['articles.summary_attempts', 3] },
      ],
    });
  });
});

describe('saveArticleSummary', () => {
  it('まだ要約の無い記事にだけ保存する', async () => {
    const { set, where } = mockUpdate();

    await expect(saveArticleSummary(1, '要約')).resolves.toBe(true);

    expect(set).toHaveBeenCalledWith({ summary: '要約' });
    expect(where).toHaveBeenCalledWith({
      and: [{ eq: ['articles.id', 1] }, { isNull: 'articles.summary' }],
    });
  });

  it('ほかの実行が先に保存していたら false を返す', async () => {
    mockUpdate(0);

    await expect(saveArticleSummary(1, '要約')).resolves.toBe(false);
  });
});
