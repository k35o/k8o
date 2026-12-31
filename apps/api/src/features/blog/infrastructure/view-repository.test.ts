import { db } from '@repo/database';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  findPublishedBlogId,
  incrementBlogView,
  incrementBlogViewDaily,
} from './view-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

const PUBLISHED_ID = 9001;
const OTHER_ID = 9002;
const DRAFT_ID = 9003;

describe('view-repository', () => {
  beforeAll(async () => {
    await db.insert(db._schema.blogs).values([
      { id: PUBLISHED_ID, slug: 'test-published', published: true },
      { id: OTHER_ID, slug: 'test-other', published: true },
      { id: DRAFT_ID, slug: 'test-draft', published: false },
    ]);
  });

  beforeEach(async () => {
    await db.delete(db._schema.blogViews);
    await db.delete(db._schema.blogViewDailies);
  });

  describe('正常系', () => {
    it('公開済みの記事の id を slug で引く', async () => {
      await expect(findPublishedBlogId('test-other')).resolves.toBe(OTHER_ID);
    });

    it('累計は、行が無ければ 1 から始め、あれば 1 ずつ足す', async () => {
      await incrementBlogView(PUBLISHED_ID);
      await incrementBlogView(PUBLISHED_ID);
      await incrementBlogView(OTHER_ID);

      const rows = await db.query.blogViews.findMany();
      expect(rows.toSorted((a, b) => a.blogId - b.blogId)).toStrictEqual([
        { blogId: PUBLISHED_ID, views: 2 },
        { blogId: OTHER_ID, views: 1 },
      ]);
    });

    it('日ごとの数は、記事と日付の組ごとに 1 ずつ足す', async () => {
      await incrementBlogViewDaily(PUBLISHED_ID, '2026-10-08');
      await incrementBlogViewDaily(PUBLISHED_ID, '2026-10-08');
      await incrementBlogViewDaily(PUBLISHED_ID, '2026-10-09');
      await incrementBlogViewDaily(OTHER_ID, '2026-10-08');

      const rows = await db.query.blogViewDailies.findMany();
      expect(
        rows.toSorted(
          (a, b) => a.blogId - b.blogId || a.date.localeCompare(b.date),
        ),
      ).toStrictEqual([
        { blogId: PUBLISHED_ID, date: '2026-10-08', views: 2 },
        { blogId: PUBLISHED_ID, date: '2026-10-09', views: 1 },
        { blogId: OTHER_ID, date: '2026-10-08', views: 1 },
      ]);
    });
  });

  describe('異常系', () => {
    it.each([
      ['下書きの', 'test-draft'],
      ['無い', 'test-unknown'],
    ])('%s記事の slug には null を返す', async (_, slug) => {
      await expect(findPublishedBlogId(slug)).resolves.toBeNull();
    });
  });
});
