import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  countInquiries,
  findInquiries,
  insertInquiry,
} from './inquiry-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

const BLOG_ID = 9001;

describe('inquiry-repository', () => {
  beforeEach(async () => {
    await db.delete(db._schema.blogComment);
    await db.delete(db._schema.comments);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('お問い合わせを保存すると、評価も記事も無いものとして返る', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-10-09T00:00:00.000Z'));

      await insertInquiry('質問です');

      await expect(
        findInquiries({ page: 1, pageSize: 10 }),
      ).resolves.toStrictEqual({
        items: [
          {
            id: expect.any(Number),
            message: '質問です',
            createdAt: '2026-10-09T00:00:00.000Z',
            feedbackName: null,
            blogSlug: null,
          },
        ],
        total: 1,
      });
    });

    it('記事へのフィードバックには、評価の名前と記事の slug を添え、新しい順に返す', async () => {
      await db
        .insert(db._schema.blogs)
        .values({ id: BLOG_ID, slug: 'test-published', published: true });
      await db.insert(db._schema.comments).values([
        {
          id: 1,
          message: 'お問い合わせ',
          createdAt: '2026-10-02T00:00:00.000Z',
        },
        {
          id: 2,
          message: null,
          feedbackId: 1,
          createdAt: '2026-10-01T00:00:00.000Z',
        },
      ]);
      await db
        .insert(db._schema.blogComment)
        .values({ blogId: BLOG_ID, commentId: 2 });

      const { items } = await findInquiries({ page: 1, pageSize: 10 });

      expect(items).toStrictEqual([
        {
          id: 1,
          message: 'お問い合わせ',
          createdAt: '2026-10-02T00:00:00.000Z',
          feedbackName: null,
          blogSlug: null,
        },
        {
          id: 2,
          message: null,
          createdAt: '2026-10-01T00:00:00.000Z',
          feedbackName: 'good',
          blogSlug: 'test-published',
        },
      ]);
    });

    it('お問い合わせとフィードバックを数え、最後に受けた時刻を添えて返す', async () => {
      await db.insert(db._schema.comments).values([
        { message: '1', createdAt: '2026-10-02T00:00:00.000Z' },
        { message: '2', createdAt: '2026-10-01T00:00:00.000Z' },
      ]);

      await expect(countInquiries()).resolves.toStrictEqual({
        total: 2,
        latestReceivedAt: '2026-10-02T00:00:00.000Z',
      });
    });
  });

  describe('エッジケース', () => {
    it('1 件も無ければ、数は 0、時刻は null にする', async () => {
      await expect(countInquiries()).resolves.toStrictEqual({
        total: 0,
        latestReceivedAt: null,
      });
    });

    it('同じ時刻のお問い合わせがページの境目にかかっても、1 回ずつ返す', async () => {
      const createdAt = '2026-10-01T00:00:00.000Z';
      await db.insert(db._schema.comments).values([
        { id: 1, message: '1', createdAt },
        { id: 2, message: '2', createdAt },
        { id: 3, message: '3', createdAt },
      ]);

      const pages = await Promise.all(
        [1, 2].map((page) => findInquiries({ page, pageSize: 2 })),
      );

      expect(
        pages.map(({ items, total }) => ({
          ids: items.map(({ id }) => id),
          total,
        })),
      ).toStrictEqual([
        { ids: [3, 2], total: 3 },
        { ids: [1], total: 3 },
      ]);
    });

    it('1 件も無ければ、空の一覧と 0 を返す', async () => {
      await expect(
        findInquiries({ page: 1, pageSize: 10 }),
      ).resolves.toStrictEqual({ items: [], total: 0 });
    });
  });
});
