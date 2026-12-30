import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ORIGIN, post, sendJson } from '../../../shared/http/testing.ts';
import { insertBlogFeedback } from '../infrastructure/feedback-repository.ts';
import {
  findPublishedBlogId,
  incrementBlogView,
  incrementBlogViewDaily,
} from '../infrastructure/view-repository.ts';

// app はほかの機能の repository も読み込み、DB のクライアントを作ってしまうので、空の db に差し替える
vi.mock('@repo/database', () => ({ db: {} }));
vi.mock('../infrastructure/view-repository.ts', () => ({
  findPublishedBlogId: vi.fn(),
  incrementBlogView: vi.fn(),
  incrementBlogViewDaily: vi.fn(),
}));
vi.mock('../infrastructure/feedback-repository.ts', () => ({
  insertBlogFeedback: vi.fn(),
}));

const VIEWS_PATH = '/public/blogs/media-pseudos/views';
const FEEDBACK_PATH = '/public/blogs/media-pseudos/feedback';

describe('/public/blogs', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(findPublishedBlogId).mockResolvedValue(7);
    vi.mocked(incrementBlogView).mockResolvedValue();
    vi.mocked(incrementBlogViewDaily).mockResolvedValue();
    vi.mocked(insertBlogFeedback).mockResolvedValue();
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
        expect(findPublishedBlogId).toHaveBeenCalledWith('media-pseudos');
        expect(incrementBlogView).toHaveBeenCalledWith(7);
      });
    });

    describe('POST /public/blogs/:slug/feedback', () => {
      it('評価とコメントを公開済みの記事に紐付けて保存する', async () => {
        const res = await sendJson(FEEDBACK_PATH, {
          feedbackId: 1,
          comment: '分かりやすかった',
        });

        expect(res.status).toBe(204);
        expect(findPublishedBlogId).toHaveBeenCalledWith('media-pseudos');
        expect(insertBlogFeedback).toHaveBeenCalledWith({
          blogId: 7,
          feedbackId: 1,
          message: '分かりやすかった',
        });
      });

      it('評価の無いコメントだけのフィードバックも受け付ける', async () => {
        const res = await sendJson(FEEDBACK_PATH, {
          feedbackId: null,
          comment: '続きが読みたい',
        });

        expect(res.status).toBe(204);
        expect(insertBlogFeedback).toHaveBeenCalledWith({
          blogId: 7,
          feedbackId: null,
          message: '続きが読みたい',
        });
      });

      it('評価だけのときはコメントを null で保存する', async () => {
        const res = await sendJson(FEEDBACK_PATH, {
          feedbackId: 2,
          comment: '',
        });

        expect(res.status).toBe(204);
        expect(insertBlogFeedback).toHaveBeenCalledWith({
          blogId: 7,
          feedbackId: 2,
          message: null,
        });
      });
    });
  });

  describe('異常系', () => {
    describe('POST /public/blogs/:slug/views', () => {
      it('公開済みの記事が無ければ 404 を返す', async () => {
        vi.mocked(findPublishedBlogId).mockResolvedValue(null);

        const res = await post(VIEWS_PATH, { Origin: ORIGIN });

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
        expect(findPublishedBlogId).not.toHaveBeenCalled();
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_request',
        });
      });

      it.each(['Uppercase', 'dot.slug', '%E3%81%82'])(
        'slug に記事の slug で使わない字（%s）があれば、DB を読まずに 400 を返す',
        async (slug) => {
          const res = await post(`/public/blogs/${slug}/views`, {
            Origin: ORIGIN,
          });

          expect(res.status).toBe(400);
          expect(findPublishedBlogId).not.toHaveBeenCalled();
        },
      );

      it('DB が失敗したら、中身を出さずに 500 を返す', async () => {
        vi.mocked(incrementBlogView).mockRejectedValue(new Error('db secret'));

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
        expect(insertBlogFeedback).not.toHaveBeenCalled();
      });

      it('公開済みの記事が無ければ 404 にする', async () => {
        vi.mocked(findPublishedBlogId).mockResolvedValue(null);

        const res = await sendJson(FEEDBACK_PATH, {
          feedbackId: 1,
          comment: '',
        });

        expect(res.status).toBe(404);
        expect(insertBlogFeedback).not.toHaveBeenCalled();
      });
    });
  });

  describe('エッジケース', () => {
    describe('POST /public/blogs/:slug/views', () => {
      it('200字の slug は受け付けて DB を読む', async () => {
        const slug = 'a'.repeat(200);

        const res = await post(`/public/blogs/${slug}/views`, {
          Origin: ORIGIN,
        });

        expect(res.status).toBe(204);
        expect(findPublishedBlogId).toHaveBeenCalledWith(slug);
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
