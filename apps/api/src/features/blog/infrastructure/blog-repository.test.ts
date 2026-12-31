import { db } from '@repo/database';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { countBlogs, findBlogs } from './blog-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

const slugsOf = async (
  query: Parameters<typeof findBlogs>[0],
): Promise<string[]> => (await findBlogs(query)).items.map(({ slug }) => slug);

// マイグレーションが入れた記事と、それを指す行を空にする
const clearBlogs = async (): Promise<void> => {
  await db.delete(db._schema.blogViewDailies);
  await db.delete(db._schema.blogViews);
  await db.delete(db._schema.blogComment);
  await db.delete(db._schema.blogTag);
  await db.delete(db._schema.talkTag);
  await db.delete(db._schema.talks);
  await db.delete(db._schema.blogs);
};

describe('findBlogs', () => {
  beforeAll(async () => {
    await clearBlogs();

    // same-1 と same-2 は、作った日時も閲覧数も同じ
    await db.insert(db._schema.blogs).values([
      {
        id: 1,
        slug: 'oldest',
        published: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 2,
        slug: 'same-1',
        published: true,
        createdAt: '2026-02-01T00:00:00.000Z',
      },
      {
        id: 3,
        slug: 'same-2',
        published: true,
        createdAt: '2026-02-01T00:00:00.000Z',
      },
      {
        id: 4,
        slug: 'draft',
        published: false,
        createdAt: '2026-03-01T00:00:00.000Z',
      },
    ]);
    await db.insert(db._schema.blogViews).values([
      { blogId: 1, views: 30 },
      { blogId: 2, views: 5 },
      { blogId: 3, views: 5 },
    ]);
    await db.delete(db._schema.tags);
    await db.insert(db._schema.tags).values([
      { id: 1, name: 'CSS' },
      { id: 2, name: 'React' },
    ]);
    await db.insert(db._schema.blogTag).values([
      { blogId: 1, tagId: 1 },
      { blogId: 1, tagId: 2 },
      { blogId: 2, tagId: 2 },
    ]);
    await db.insert(db._schema.comments).values([
      { id: 1, message: '1' },
      { id: 2, message: '2' },
      { id: 3, message: '3' },
    ]);
    await db.insert(db._schema.blogComment).values([
      { blogId: 1, commentId: 1 },
      { blogId: 1, commentId: 2 },
      { blogId: 2, commentId: 3 },
    ]);
  });

  describe('正常系', () => {
    it('記事ごとの閲覧数・フィードバックの数・タグを添えて返す', async () => {
      const { items, total } = await findBlogs({
        status: 'all',
        sort: 'recent',
        page: 1,
        pageSize: 10,
      });

      expect(total).toBe(4);
      expect(items).toStrictEqual([
        {
          slug: 'draft',
          published: false,
          createdAt: '2026-03-01T00:00:00.000Z',
          views: 0,
          feedbackCount: 0,
          tags: [],
        },
        {
          slug: 'same-2',
          published: true,
          createdAt: '2026-02-01T00:00:00.000Z',
          views: 5,
          feedbackCount: 0,
          tags: [],
        },
        {
          slug: 'same-1',
          published: true,
          createdAt: '2026-02-01T00:00:00.000Z',
          views: 5,
          feedbackCount: 1,
          tags: ['React'],
        },
        {
          slug: 'oldest',
          published: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          views: 30,
          feedbackCount: 2,
          tags: expect.any(Array),
        },
      ]);
      expect(items.at(-1)?.tags.toSorted()).toStrictEqual(['CSS', 'React']);
    });

    it.each([
      ['published', ['same-2', 'same-1', 'oldest']],
      ['draft', ['draft']],
    ] as const)(
      'status が %s なら、その状態の記事だけを返し、総数もその数にする',
      async (status, slugs) => {
        const { items, total } = await findBlogs({
          status,
          sort: 'recent',
          page: 1,
          pageSize: 10,
        });

        expect(items.map(({ slug }) => slug)).toStrictEqual(slugs);
        expect(total).toBe(slugs.length);
      },
    );

    it('views で並べると、閲覧数の多い順に返し、数えていない記事は最後になる', async () => {
      await expect(
        slugsOf({ status: 'all', sort: 'views', page: 1, pageSize: 10 }),
      ).resolves.toStrictEqual(['oldest', 'same-2', 'same-1', 'draft']);
    });
  });

  describe('エッジケース', () => {
    it.each(['recent', 'views'] as const)(
      '同じ値の記事がページの境目にかかっても、%s の並びでどの記事も 1 回ずつ返す',
      async (sort) => {
        const pages = await Promise.all(
          [1, 2, 3, 4].map((page) =>
            slugsOf({ status: 'all', sort, page, pageSize: 1 }),
          ),
        );

        expect(pages.flat()).toStrictEqual(
          await slugsOf({ status: 'all', sort, page: 1, pageSize: 10 }),
        );
      },
    );

    it('最後のページを過ぎたら、総数だけを返す', async () => {
      await expect(
        findBlogs({ status: 'all', sort: 'recent', page: 2, pageSize: 10 }),
      ).resolves.toStrictEqual({ items: [], total: 4 });
    });
  });
});

describe('countBlogs', () => {
  beforeEach(clearBlogs);

  describe('正常系', () => {
    it('公開済みと下書きの記事を分けて数え、閲覧数の合計を添えて返す', async () => {
      await db.insert(db._schema.blogs).values([
        { id: 1, slug: 'a', published: true },
        { id: 2, slug: 'b', published: true },
        { id: 3, slug: 'c', published: false },
      ]);
      await db.insert(db._schema.blogViews).values([
        { blogId: 1, views: 30 },
        { blogId: 2, views: 5 },
      ]);

      await expect(countBlogs()).resolves.toStrictEqual({
        published: 2,
        drafts: 1,
        totalViews: 35,
      });
    });
  });

  describe('エッジケース', () => {
    it('記事が無ければ、どれも 0 にする', async () => {
      await expect(countBlogs()).resolves.toStrictEqual({
        published: 0,
        drafts: 0,
        totalViews: 0,
      });
    });
  });
});
