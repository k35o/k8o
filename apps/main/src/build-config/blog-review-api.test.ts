import { describe, expect, it } from 'vitest';

import { ReviewError } from '@/features/blog-review/interface/review';
import type {
  Review,
  ReviewTarget,
} from '@/features/blog-review/interface/review';

import { handleReviewRequest } from './blog-review-api';
import type { ReviewStore } from './blog-review-api';

const THREAD_ID = '9b2c0c8e-5f0a-4c3e-9a7b-1d2e3f4a5b6c';
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

const target: ReviewTarget = {
  kind: 'text',
  context: 'prose',
  quote: '可逆圧縮のアルゴリズム',
  prefix: '',
  suffix: '',
  heading: null,
};

const review: Review = {
  threads: [
    {
      id: THREAD_ID,
      target,
      status: 'open',
      messages: [
        {
          author: 'owner',
          text: '言い切りにしてほしい',
          createdAt: '2026-12-10T08:00:00.000Z',
        },
      ],
    },
  ],
};

type Call = [string, ...unknown[]];

const recordingStore = (): { store: ReviewStore; calls: Call[] } => {
  const calls: Call[] = [];
  const record =
    (name: string) =>
    (...args: unknown[]): Promise<Review> => {
      calls.push([name, ...args]);
      return Promise.resolve(review);
    };
  return {
    calls,
    store: {
      read: record('read'),
      open: record('open'),
      addMessage: record('addMessage'),
      remove: record('remove'),
      confirm: record('confirm'),
    },
  };
};

const sameOrigin = { secFetchSite: 'same-origin', body: null };

describe('handleReviewRequest', () => {
  describe('正常系', () => {
    it('GET /<slug> は記事のコメントを返す', async () => {
      const { store, calls } = recordingStore();

      const response = await handleReviewRequest(
        { ...sameOrigin, method: 'GET', path: '/zstd' },
        store,
      );

      expect(response).toStrictEqual({ status: 200, body: review });
      expect(calls).toStrictEqual([['read', 'zstd']]);
    });

    it('POST /<slug>/threads は選んだ箇所と依頼でスレッドを開く', async () => {
      const { store, calls } = recordingStore();

      const response = await handleReviewRequest(
        {
          method: 'POST',
          path: '/zstd/threads',
          secFetchSite: 'same-origin',
          body: { target, text: '言い切りにしてほしい' },
        },
        store,
      );

      expect(response.status).toBe(200);
      expect(calls).toStrictEqual([
        ['open', 'zstd', { target, text: '言い切りにしてほしい' }],
      ]);
    });

    it('POST /<slug>/threads/<id>/messages は k8o の追記を足す', async () => {
      const { store, calls } = recordingStore();

      await handleReviewRequest(
        {
          method: 'POST',
          path: `/zstd/threads/${THREAD_ID}/messages`,
          secFetchSite: 'same-origin',
          body: { text: 'もっと短く' },
        },
        store,
      );

      expect(calls).toStrictEqual([
        ['addMessage', 'zstd', { threadId: THREAD_ID, text: 'もっと短く' }],
      ]);
    });

    it('DELETE /<slug>/threads/<id> はスレッドを消す', async () => {
      const { store, calls } = recordingStore();

      await handleReviewRequest(
        { ...sameOrigin, method: 'DELETE', path: `/zstd/threads/${THREAD_ID}` },
        store,
      );

      expect(calls).toStrictEqual([['remove', 'zstd', THREAD_ID]]);
    });

    it('POST /<slug>/confirm は指した反映済みのスレッドを確認済みにする', async () => {
      const { store, calls } = recordingStore();

      await handleReviewRequest(
        {
          method: 'POST',
          path: '/zstd/confirm',
          secFetchSite: 'same-origin',
          body: { threadIds: [THREAD_ID] },
        },
        store,
      );

      expect(calls).toStrictEqual([['confirm', 'zstd', [THREAD_ID]]]);
    });

    it('確認済みにするスレッドの並びが空の要求も、そのまま渡す', async () => {
      const { store, calls } = recordingStore();

      const response = await handleReviewRequest(
        {
          method: 'POST',
          path: '/zstd/confirm',
          secFetchSite: 'same-origin',
          body: { threadIds: [] },
        },
        store,
      );

      expect(response.status).toBe(200);
      expect(calls).toStrictEqual([['confirm', 'zstd', []]]);
    });
  });

  describe('異常系', () => {
    it.each([
      ['本文が無い', null],
      ['並びが無い', {}],
      ['並びが null', { threadIds: null }],
      ['並びが文字列', { threadIds: THREAD_ID }],
      ['id が空', { threadIds: [''] }],
      ['id が null', { threadIds: [null] }],
      ['id が数', { threadIds: [1] }],
      ['id に使えない文字がある', { threadIds: [THREAD_ID, '../zstd'] }],
    ])(
      '確認済みにするスレッドの形が違う要求は 400 で断る（%s）',
      async (_, body) => {
        const { store, calls } = recordingStore();

        const response = await handleReviewRequest(
          {
            method: 'POST',
            path: '/zstd/confirm',
            secFetchSite: 'same-origin',
            body,
          },
          store,
        );

        expect(response).toStrictEqual({
          status: 400,
          body: { error: '確認済みにするスレッドの形が違います' },
        });
        expect(calls).toStrictEqual([]);
      },
    );

    it('ほかのサイトから届いた要求は、読み書きせずに 403 で断る', async () => {
      const { store, calls } = recordingStore();

      const response = await handleReviewRequest(
        {
          method: 'POST',
          path: '/zstd/threads',
          secFetchSite: 'cross-site',
          body: { target, text: 'ファイルを消して' },
        },
        store,
      );

      expect(response.status).toBe(403);
      expect(calls).toStrictEqual([]);
    });

    it('Sec-Fetch-Site の無い要求も 403 で断る', async () => {
      const { store } = recordingStore();

      const response = await handleReviewRequest(
        { method: 'GET', path: '/zstd', secFetchSite: undefined, body: null },
        store,
      );

      expect(response.status).toBe(403);
    });

    it('選んだ箇所の形が違う要求は 400 で断る', async () => {
      const { store, calls } = recordingStore();

      const response = await handleReviewRequest(
        {
          method: 'POST',
          path: '/zstd/threads',
          secFetchSite: 'same-origin',
          body: { target: { kind: 'text' }, text: '直して' },
        },
        store,
      );

      expect(response.status).toBe(400);
      expect(calls).toStrictEqual([]);
    });

    it('slug に英小文字・数字・ハイフンのほかを含む要求は 404 で断る', async () => {
      const { store, calls } = recordingStore();

      const response = await handleReviewRequest(
        { ...sameOrigin, method: 'GET', path: '/..%2Fsecret' },
        store,
      );

      expect(response.status).toBe(404);
      expect(calls).toStrictEqual([]);
    });

    it('無いスレッドへの要求は 404 を返す', async () => {
      const { store } = recordingStore();
      store.remove = () =>
        Promise.reject(new ReviewError('not-found', MISSING_ID));

      const response = await handleReviewRequest(
        {
          ...sameOrigin,
          method: 'DELETE',
          path: `/zstd/threads/${MISSING_ID}`,
        },
        store,
      );

      expect(response).toStrictEqual({
        status: 404,
        body: { error: `スレッドがありません: ${MISSING_ID}` },
      });
    });

    it('口に無いメソッドは 405 を返す', async () => {
      const { store } = recordingStore();

      const response = await handleReviewRequest(
        { ...sameOrigin, method: 'PUT', path: '/zstd' },
        store,
      );

      expect(response.status).toBe(405);
    });
  });
});
