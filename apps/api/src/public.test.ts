import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from './index.ts';
import { DAILY_CACHE_CONTROL, ORIGIN, post } from './shared/http/testing.ts';
import { breakTable } from './testing/break-table.ts';

const VIEWS_PATH = '/public/blogs/media-pseudos/views';

// 経路ごとの応答は、それぞれの features/*/interface/public-routes.test.ts で確かめる
describe('公開 API', () => {
  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await db
      .insert(db._schema.blogs)
      .values({ id: 7, slug: 'media-pseudos', published: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    describe('CORS と CSRF', () => {
      it.each(['https://k8o.me', 'https://www.k8o.me'])(
        '%s からのプリフライトに、その Origin を許可して答える',
        async (origin) => {
          const res = await app.request(VIEWS_PATH, {
            method: 'OPTIONS',
            headers: {
              Origin: origin,
              'Access-Control-Request-Method': 'POST',
              'Access-Control-Request-Headers': 'content-type',
            },
          });

          expect(res.status).toBe(204);
          expect(res.headers.get('access-control-allow-origin')).toBe(origin);
          expect(res.headers.get('access-control-allow-headers')).toMatch(
            /content-type/iu,
          );
          expect(res.headers.get('access-control-max-age')).toBe('7200');
          expect(res.headers.get('access-control-allow-methods')).toBe('POST');
        },
      );

      it('ブラウザと同じく Sec-Fetch-Site: same-site を付けても、許可した Origin からの POST は通す', async () => {
        const res = await post(VIEWS_PATH, {
          Origin: 'https://www.k8o.me',
          'Sec-Fetch-Site': 'same-site',
        });

        expect(res.status).toBe(204);
      });

      it('書き込みの応答は Origin ごとに変わるので、Vary に Origin を付ける', async () => {
        const res = await post(VIEWS_PATH, { Origin: ORIGIN });

        expect(res.status).toBe(204);
        expect(res.headers.get('vary')).toMatch(/Origin/u);
      });

      it.each([
        ['OPTIONS', '/mcp'],
        ['OPTIONS', '/cron/sync-articles'],
        ['POST', '/cron/sync-articles'],
      ])(
        '%s %s には cors と csrf を掛けない（Bearer の認可で 401 になる）',
        async (method, path) => {
          const res = await app.request(path, {
            method,
            headers: {
              Origin: 'https://evil.example',
              'Access-Control-Request-Method': 'POST',
            },
          });

          expect(res.status).toBe(401);
          expect(res.headers.get('access-control-allow-origin')).toBeNull();
        },
      );
    });

    describe('ローカルの main からの呼び出し', () => {
      it.each([
        'https://main.k8o.localhost',
        'https://main.k8o.localhost:1355',
        'https://api-dev-server.main.k8o.localhost:1355',
      ])('dev サーバーでは %s からの POST を通す', async (origin) => {
        vi.stubEnv('NODE_ENV', 'development');

        const res = await post(VIEWS_PATH, { Origin: origin });

        expect(res.status).toBe(204);
        expect(res.headers.get('access-control-allow-origin')).toBe(origin);
      });
    });

    describe('公開の GET', () => {
      const PATH = '/public/browser-support';

      it.each([
        ['許可していない Origin', { Origin: 'https://evil.example' }],
        ['Origin の無い', {}],
      ])(
        '%s からの GET にも * を返し、Vary に Origin を付けない',
        async (_, headers) => {
          const res = await app.request(PATH, { headers });

          expect(res.status).toBe(200);
          expect(res.headers.get('access-control-allow-origin')).toBe('*');
          expect(res.headers.get('vary')).toBeNull();
        },
      );

      it('HEAD は本文を返さず、GET と同じヘッダーを返す', async () => {
        const res = await app.request(PATH, {
          method: 'HEAD',
          headers: { Origin: ORIGIN },
        });

        expect(res.status).toBe(200);
        expect(res.headers.get('access-control-allow-origin')).toBe('*');
        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
        await expect(res.text()).resolves.toBe('');
      });
    });
  });

  describe('異常系', () => {
    describe('CORS と CSRF', () => {
      it('許可していない Origin のプリフライトには、Origin を許可しない', async () => {
        const res = await app.request(VIEWS_PATH, {
          method: 'OPTIONS',
          headers: {
            Origin: 'https://evil.example',
            'Access-Control-Request-Method': 'POST',
          },
        });

        expect(res.headers.get('access-control-allow-origin')).toBeNull();
      });

      it.each([
        ['許可していない Origin', { Origin: 'https://evil.example' }],
        ['Origin の無い', {}],
      ])(
        '%s からの本文の無い POST は 403 にして数えない',
        async (_, headers) => {
          const res = await post(VIEWS_PATH, headers);

          expect(res.status).toBe(403);
          await expect(res.json()).resolves.toStrictEqual({
            ok: false,
            error: 'forbidden',
          });
          await expect(db.query.blogViews.findMany()).resolves.toStrictEqual(
            [],
          );
        },
      );
    });

    describe('ローカルの main からの呼び出し', () => {
      it('dev サーバーでなければ、ローカルの main からの POST も 403 にする', async () => {
        vi.stubEnv('NODE_ENV', 'production');

        const res = await post(VIEWS_PATH, {
          Origin: 'https://main.k8o.localhost:1355',
        });

        expect(res.status).toBe(403);
      });

      it.each([
        'http://main.k8o.localhost:1355',
        'https://main.k8o.localhost.evil.example',
        'https://a.b.main.k8o.localhost:1355',
        'https://api.k8o.localhost:1355',
      ])(
        'dev サーバーでも、似せた Origin（%s）は 403 にする',
        async (origin) => {
          vi.stubEnv('NODE_ENV', 'development');

          const res = await post(VIEWS_PATH, { Origin: origin });

          expect(res.status).toBe(403);
          expect(res.headers.get('access-control-allow-origin')).toBeNull();
        },
      );
    });

    describe('公開の GET', () => {
      const PATH = '/public/browser-support';

      it.each([
        ['GET', `${PATH}?v=1`],
        ['GET', `${PATH}?`],
        ['GET', `${PATH}/features/grid?v=1`],
        ['HEAD', `${PATH}?v=1`],
      ])(
        'query 付きの %s %s は、DB を読まずに 400 を返し、キャッシュさせない',
        async (method, path) => {
          const select = vi.spyOn(db, 'select');

          const res = await app.request(path, { method });

          expect(res.status).toBe(400);
          expect(res.headers.get('cache-control')).toBe('no-store');
          expect(select).not.toHaveBeenCalled();
        },
      );

      it('query 付きの GET の 400 は、ほかの公開ルートと同じ形の JSON で返す', async () => {
        const res = await app.request(`${PATH}?v=1`);

        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_request',
        });
      });

      it('DB が失敗したら、中身を出さずに 500 を返し、キャッシュさせない', async () => {
        await breakTable(db._schema.browserSupportDatasets);

        const res = await app.request(PATH);

        expect(res.status).toBe(500);
        expect(res.headers.get('cache-control')).toBe('no-store');
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'internal_error',
        });
      });

      it('未定義のパスの 404 はキャッシュさせない', async () => {
        const res = await app.request('/public/unknown');

        expect(res.status).toBe(404);
        expect(res.headers.get('cache-control')).toBe('no-store');
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'not_found',
        });
      });
    });
  });

  describe('エッジケース', () => {
    describe('本文の上限', () => {
      it('本文の上限を超えたら 413 を返す', async () => {
        const res = await app.request(VIEWS_PATH, {
          method: 'POST',
          headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' },
          body: 'a'.repeat(64 * 1024 + 1),
        });

        expect(res.status).toBe(413);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        await expect(db.query.blogViews.findMany()).resolves.toStrictEqual([]);
      });

      it('Content-Length で上限を超えると分かれば、本文を読まずに 413 を返す', async () => {
        const res = await app.request(VIEWS_PATH, {
          method: 'POST',
          headers: {
            Origin: ORIGIN,
            'Content-Type': 'text/plain',
            'Content-Length': String(64 * 1024 + 1),
          },
          body: 'a',
        });

        expect(res.status).toBe(413);
      });
    });
  });
});
