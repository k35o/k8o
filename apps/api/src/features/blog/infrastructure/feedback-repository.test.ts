import { db } from '@repo/database';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { insertBlogFeedback } from './feedback-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

const BLOG_ID = 9001;

describe('insertBlogFeedback', () => {
  beforeAll(async () => {
    await db
      .insert(db._schema.blogs)
      .values({ id: BLOG_ID, slug: 'test-published', published: true });
  });

  beforeEach(async () => {
    await db.delete(db._schema.blogComment);
    await db.delete(db._schema.comments);
  });

  describe('正常系', () => {
    it('コメントを保存し、その記事に紐付ける', async () => {
      await insertBlogFeedback({
        blogId: BLOG_ID,
        feedbackId: 1,
        message: '分かりやすかった',
      });

      const comments = await db.query.comments.findMany();
      expect(comments).toMatchObject([
        { feedbackId: 1, message: '分かりやすかった' },
      ]);
      await expect(db.query.blogComment.findMany()).resolves.toStrictEqual([
        { blogId: BLOG_ID, commentId: comments[0]?.id },
      ]);
    });
  });

  describe('異常系', () => {
    it('記事に紐付けられなければ、コメントも残さない', async () => {
      await expect(
        insertBlogFeedback({ blogId: 9999, feedbackId: 1, message: 'x' }),
      ).rejects.toThrow('blog_comment');

      await expect(db.query.comments.findMany()).resolves.toStrictEqual([]);
    });
  });
});
