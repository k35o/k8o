import { db } from '@repo/database';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findOverview } from './overview-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

describe('findOverview', () => {
  beforeEach(async () => {
    // マイグレーションが入れた行も含めて、数えるものと、それを指す行を空にする
    await db.delete(db._schema.blogViewDailies);
    await db.delete(db._schema.blogViews);
    await db.delete(db._schema.blogComment);
    await db.delete(db._schema.blogTag);
    await db.delete(db._schema.talkTag);
    await db.delete(db._schema.talks);
    await db.delete(db._schema.blogs);
    await db.delete(db._schema.comments);
    await db.delete(db._schema.articles);
    await db.delete(db._schema.articleSources);
  });

  describe('正常系', () => {
    it('記事・閲覧・お問い合わせ・Readings を数え、最後の時刻を添えて返す', async () => {
      await db.insert(db._schema.blogs).values([
        { id: 1, slug: 'a', published: true },
        { id: 2, slug: 'b', published: true },
        { id: 3, slug: 'c', published: false },
      ]);
      await db.insert(db._schema.blogViews).values([
        { blogId: 1, views: 30 },
        { blogId: 2, views: 5 },
      ]);
      await db.insert(db._schema.comments).values([
        { message: '1', createdAt: '2026-10-02T00:00:00.000Z' },
        { message: '2', createdAt: '2026-10-01T00:00:00.000Z' },
      ]);
      await db.insert(db._schema.articleSources).values([
        { id: 1, title: 'A', url: 'https://a.example/feed', type: 'feed' },
        { id: 2, title: 'B', url: 'https://b.example/feed', type: 'feed' },
      ]);
      await db.insert(db._schema.articles).values(
        [
          '2026-09-01T00:00:00.000Z',
          '2026-09-03T00:00:00.000Z',
          '2026-09-02T00:00:00.000Z',
        ].map((publishedAt, i) => ({
          articleSourceId: 1,
          title: '記事',
          url: `https://a.example/${i}`,
          publishedAt,
        })),
      );

      await expect(findOverview()).resolves.toStrictEqual({
        blogs: { published: 2, drafts: 1, totalViews: 35 },
        inquiries: { total: 2, latestReceivedAt: '2026-10-02T00:00:00.000Z' },
        readingList: {
          articles: 3,
          sources: 2,
          latestPublishedAt: '2026-09-03T00:00:00.000Z',
        },
      });
    });
  });

  describe('エッジケース', () => {
    it('何も無ければ、数は 0、時刻は null にする', async () => {
      await expect(findOverview()).resolves.toStrictEqual({
        blogs: { published: 0, drafts: 0, totalViews: 0 },
        inquiries: { total: 0, latestReceivedAt: null },
        readingList: { articles: 0, sources: 0, latestPublishedAt: null },
      });
    });
  });
});
