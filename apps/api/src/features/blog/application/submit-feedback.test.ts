import { db } from '@repo/database';
import { beforeEach, describe, expect, it } from 'vitest';

import { submitBlogFeedback } from './submit-feedback.ts';

describe('submitBlogFeedback', () => {
  beforeEach(async () => {
    await db.insert(db._schema.blogs).values([
      { id: 7, slug: 'media-pseudos', published: true },
      { id: 8, slug: 'draft', published: false },
    ]);
  });

  describe('正常系', () => {
    it('公開済みの記事に紐付けて保存する', async () => {
      await expect(
        submitBlogFeedback('media-pseudos', { feedbackId: 1, comment: '良い' }),
      ).resolves.toBe('submitted');

      const comments = await db.query.comments.findMany();
      expect(comments).toMatchObject([{ feedbackId: 1, message: '良い' }]);
      await expect(db.query.blogComment.findMany()).resolves.toStrictEqual([
        { blogId: 7, commentId: comments[0]?.id },
      ]);
    });
  });

  describe('異常系', () => {
    it.each(['draft', 'missing'])(
      '公開済みの記事が無ければ保存しない（%s）',
      async (slug) => {
        await expect(
          submitBlogFeedback(slug, { feedbackId: 1, comment: '' }),
        ).resolves.toBe('not_found');

        await expect(db.query.comments.findMany()).resolves.toStrictEqual([]);
      },
    );
  });

  describe('エッジケース', () => {
    it('空のコメントは null で保存する', async () => {
      await submitBlogFeedback('media-pseudos', { feedbackId: 2, comment: '' });

      await expect(db.query.comments.findMany()).resolves.toMatchObject([
        { feedbackId: 2, message: null },
      ]);
    });
  });
});
