import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ORIGIN, post, sendJson } from '../../../shared/http/testing.ts';
import { breakTable } from '../../../testing/break-table.ts';

const VIEWS_PATH = '/public/blogs/media-pseudos/views';
const FEEDBACK_PATH = '/public/blogs/media-pseudos/feedback';
const LONGEST_SLUG = 'a'.repeat(200);

describe('/public/blogs', () => {
  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await db.insert(db._schema.blogs).values([
      { id: 7, slug: 'media-pseudos', published: true },
      { id: 8, slug: LONGEST_SLUG, published: true },
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    describe('POST /public/blogs/:slug/views', () => {
      it('公開済みの記事を数えて 204 を返し、Origin を許可する', async () => {
        const res = await post(VIEWS_PATH, { Origin: ORIGIN });

        expect(res.status).toBe(204);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        await expect(db.query.blogViews.findMany()).resolves.toStrictEqual([
          { blogId: 7, views: 1 },
        ]);
      });
    });

    describe('POST /public/blogs/:slug/feedback', () => {
      it.each([
        [
          '評価とコメントを保存する',
          { feedbackId: 1, comment: '分かりやすかった' },
          { feedbackId: 1, message: '分かりやすかった' },
        ],
        [
          '評価の無いコメントだけのフィードバックも受け付ける',
          { feedbackId: null, comment: '続きが読みたい' },
          { feedbackId: null, message: '続きが読みたい' },
        ],
        [
          '評価だけのときはコメントを null で保存する',
          { feedbackId: 2, comment: '' },
          { feedbackId: 2, message: null },
        ],
      ])('公開済みの記事に紐付けて、%s', async (_, body, stored) => {
        const res = await sendJson(FEEDBACK_PATH, body);

        expect(res.status).toBe(204);
        const comments = await db.query.comments.findMany();
        expect(comments).toMatchObject([stored]);
        await expect(db.query.blogComment.findMany()).resolves.toStrictEqual([
          { blogId: 7, commentId: comments[0]?.id },
        ]);
      });
    });
  });

  describe('異常系', () => {
    describe('POST /public/blogs/:slug/views', () => {
      it('公開済みの記事が無ければ 404 を返す', async () => {
        const res = await post('/public/blogs/missing/views', {
          Origin: ORIGIN,
        });

        expect(res.status).toBe(404);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'not_found',
        });
      });

      it('slug が長すぎれば 400 を返す', async () => {
        const res = await post(`/public/blogs/${'a'.repeat(201)}/views`, {
          Origin: ORIGIN,
        });

        expect(res.status).toBe(400);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_request',
        });
      });

      it.each(['Uppercase', 'dot.slug', '%E3%81%82'])(
        'slug に記事の slug で使わない字（%s）があれば、記事を探さずに 400 を返す',
        async (slug) => {
          const res = await post(`/public/blogs/${slug}/views`, {
            Origin: ORIGIN,
          });

          expect(res.status).toBe(400);
        },
      );

      it('DB が失敗したら、中身を出さずに 500 を返す', async () => {
        await breakTable(db._schema.blogViews);

        const res = await post(VIEWS_PATH, { Origin: ORIGIN });

        expect(res.status).toBe(500);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'internal_error',
        });
      });
    });

    describe('POST /public/blogs/:slug/feedback', () => {
      it.each([
        ['評価もコメントも無い', { feedbackId: null, comment: '' }],
        ['評価のキーの無い', { comment: '良い' }],
        ['コメントのキーの無い', { feedbackId: 1 }],
        ['コメントが null の', { feedbackId: 1, comment: null }],
        ['画面に無い評価の', { feedbackId: 3, comment: '' }],
        ['501字のコメントの', { feedbackId: null, comment: 'あ'.repeat(501) }],
      ])('%sフィードバックは 400 にする', async (_, body) => {
        const res = await sendJson(FEEDBACK_PATH, body);

        expect(res.status).toBe(400);
        await expect(db.query.comments.findMany()).resolves.toStrictEqual([]);
      });

      it('公開済みの記事が無ければ 404 にする', async () => {
        const res = await sendJson('/public/blogs/missing/feedback', {
          feedbackId: 1,
          comment: '',
        });

        expect(res.status).toBe(404);
        await expect(db.query.comments.findMany()).resolves.toStrictEqual([]);
      });
    });
  });

  describe('エッジケース', () => {
    describe('POST /public/blogs/:slug/views', () => {
      it('200字の slug は受け付けて数える', async () => {
        const res = await post(`/public/blogs/${LONGEST_SLUG}/views`, {
          Origin: ORIGIN,
        });

        expect(res.status).toBe(204);
        await expect(db.query.blogViews.findMany()).resolves.toStrictEqual([
          { blogId: 8, views: 1 },
        ]);
      });
    });

    describe('POST /public/blogs/:slug/feedback', () => {
      // 絵文字は JavaScript の length では 2 字になる
      it.each(['あ', '👍'])(
        '500字ちょうどのコメントは受け付ける（%s を並べたもの）',
        async (character) => {
          const res = await sendJson(FEEDBACK_PATH, {
            feedbackId: null,
            comment: character.repeat(500),
          });

          expect(res.status).toBe(204);
        },
      );
    });
  });
});
