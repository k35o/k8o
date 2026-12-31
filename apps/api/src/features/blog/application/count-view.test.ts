import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { breakTable } from '../../../testing/break-table.ts';
import { countBlogView } from './count-view.ts';

describe('countBlogView', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-10-09T23:30:00.000Z'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await db.insert(db._schema.blogs).values([
      { id: 7, slug: 'media-pseudos', published: true },
      { id: 8, slug: 'draft', published: false },
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('公開済みの記事の累計と、UTC の日付ごとの閲覧数を増やす', async () => {
      // 日本時間ではもう翌日になる時刻で、日付を UTC で数えることを確かめる
      vi.stubEnv('TZ', 'Asia/Tokyo');

      await expect(countBlogView('media-pseudos')).resolves.toBe('counted');

      await expect(db.query.blogViews.findMany()).resolves.toStrictEqual([
        { blogId: 7, views: 1 },
      ]);
      await expect(db.query.blogViewDailies.findMany()).resolves.toStrictEqual([
        { blogId: 7, date: '2026-10-09', views: 1 },
      ]);
    });
  });

  describe('異常系', () => {
    it.each(['draft', 'missing'])(
      '公開済みの記事が無ければ数えない（%s）',
      async (slug) => {
        await expect(countBlogView(slug)).resolves.toBe('not_found');

        await expect(db.query.blogViews.findMany()).resolves.toStrictEqual([]);
        await expect(
          db.query.blogViewDailies.findMany(),
        ).resolves.toStrictEqual([]);
      },
    );

    it('累計を増やせなければ失敗にする', async () => {
      await breakTable(db._schema.blogViews);

      await expect(countBlogView('media-pseudos')).rejects.toThrow(
        'blog_views',
      );
    });
  });

  describe('エッジケース', () => {
    it('日次の集計に失敗しても、累計を数えられれば成功にし、失敗をログに残す', async () => {
      await breakTable(db._schema.blogViewDailies);

      await expect(countBlogView('media-pseudos')).resolves.toBe('counted');

      await expect(db.query.blogViews.findMany()).resolves.toStrictEqual([
        { blogId: 7, views: 1 },
      ]);
      expect(console.error).toHaveBeenCalledOnce();
    });
  });
});
