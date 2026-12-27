import type { BaselineDataset } from '@repo/baseline/model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { insertBlogFeedback } from './features/blog/infrastructure/feedback-repository.ts';
import {
  findPublishedBlogId,
  incrementBlogView,
  incrementBlogViewDaily,
} from './features/blog/infrastructure/view-repository.ts';
import {
  findActiveDataset,
  findRecentFeatureChanges,
  findRecentSyncRuns,
} from './features/browser-support/infrastructure/browser-support-repository.ts';
import type { SyncRunSummary } from './features/browser-support/infrastructure/browser-support-repository.ts';
import { insertInquiry } from './features/inquiries/infrastructure/inquiry-repository.ts';
import { findPublicPushLogsSince } from './features/push-notification/infrastructure/push-log-repository.ts';
import {
  deleteSubscription,
  insertSubscription,
} from './features/push-notification/infrastructure/subscription-repository.ts';
import {
  findDigestsSince,
  findLatestDigestBetween,
} from './features/reading-list/infrastructure/digest-repository.ts';
import {
  findArticleSummaries,
  findRecentArticles,
} from './features/reading-list/infrastructure/reading-list-repository.ts';
import { insertReports } from './features/reports/infrastructure/report-repository.ts';
import app from './index.ts';

vi.mock('./features/blog/infrastructure/view-repository.ts', () => ({
  findPublishedBlogId: vi.fn(),
  incrementBlogView: vi.fn(),
  incrementBlogViewDaily: vi.fn(),
}));
vi.mock('./features/blog/infrastructure/feedback-repository.ts', () => ({
  insertBlogFeedback: vi.fn(),
}));
vi.mock(
  './features/browser-support/infrastructure/browser-support-repository.ts',
  () => ({
    findActiveDataset: vi.fn(),
    findRecentFeatureChanges: vi.fn(),
    findRecentSyncRuns: vi.fn(),
  }),
);
vi.mock('./features/inquiries/infrastructure/inquiry-repository.ts', () => ({
  insertInquiry: vi.fn(),
  findInquiries: vi.fn(),
}));
vi.mock(
  './features/push-notification/infrastructure/push-log-repository.ts',
  () => ({
    findPublicPushLogsSince: vi.fn(),
  }),
);
vi.mock(
  './features/push-notification/infrastructure/subscription-repository.ts',
  () => ({
    insertSubscription: vi.fn(),
    deleteSubscription: vi.fn(),
  }),
);
vi.mock(
  './features/reading-list/infrastructure/reading-list-repository.ts',
  () => ({
    findArticleSummaries: vi.fn(),
    findRecentArticles: vi.fn(),
  }),
);
vi.mock('./features/reading-list/infrastructure/digest-repository.ts', () => ({
  findDigestsSince: vi.fn(),
  findLatestDigestBetween: vi.fn(),
}));
vi.mock('./features/reports/infrastructure/report-repository.ts', () => ({
  insertReports: vi.fn(),
  findReports: vi.fn(),
  findReportTypeCounts: vi.fn(),
}));
// cron・MCP は DB クライアントを読み込むため、このテストでは差し替える
vi.mock('./mcp.ts', () => ({ mcpHandler: { fetch: vi.fn() } }));
vi.mock('./features/reading-list/interface/sync.ts', () => ({
  runArticleSync: vi.fn(),
}));
vi.mock('./features/browser-support/interface/sync.ts', () => ({
  runBrowserSupportSync: vi.fn(),
}));

const ORIGIN = 'https://k8o.me';
const VIEWS_PATH = '/public/blogs/media-pseudos/views';

const post = (path: string, headers: Record<string, string> = {}) =>
  Promise.resolve(app.request(path, { method: 'POST', headers }));

const readingListEtag = async (): Promise<string> => {
  const res = await app.request('/public/reading-list');
  return String(res.headers.get('etag'));
};

const sendJson = (
  path: string,
  body: unknown,
  {
    method = 'POST',
    origin = ORIGIN,
  }: { method?: string; origin?: string } = {},
) =>
  Promise.resolve(
    app.request(path, {
      method,
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

// RFC 8291 の例にある受信側の公開鍵
const P256DH =
  'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
const AUTH = Buffer.alloc(16).toString('base64url');
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc123';

const DAILY_CACHE_CONTROL =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400';

const ANCHOR_POSITIONING = {
  featureId: 'anchor-positioning',
  name: 'Anchor positioning',
  status: 'newly',
  baselineDate: '2026-04-01',
  resolvedDate: '2026-04-01',
  support: [{ browser: 'chrome', version: '125', date: '2024-05-14' }],
} as const satisfies BaselineDataset['features'][number];
const GRID = {
  featureId: 'grid',
  name: 'Grid',
  status: 'widely',
  baselineDate: '2020-01-15',
  resolvedDate: '2020-01-15',
  support: [{ browser: 'chrome', version: '57', date: '2017-03-09' }],
} as const satisfies BaselineDataset['features'][number];
const LIMITED_OLD = {
  featureId: 'limited-old',
  name: 'Limited old',
  status: 'limited',
  baselineDate: null,
  resolvedDate: '2024-01-15',
  support: [{ browser: 'chrome', version: '120', date: '2024-01-15' }],
} as const satisfies BaselineDataset['features'][number];
const ACTIVE_DATASET = {
  id: 3,
  upstreamVersion: '3.34.2',
  ingestedAt: '2026-07-19T06:00:00.000Z',
  dataset: {
    schemaVersion: 2,
    upstreamVersion: '3.34.2',
    features: [ANCHOR_POSITIONING, GRID, LIMITED_OLD],
    redirects: { 'old-grid': 'grid' },
    minVersions: { chrome: '120' },
  },
} satisfies NonNullable<Awaited<ReturnType<typeof findActiveDataset>>>;
const FEATURE_CHANGE = {
  featureId: 'anchor-positioning',
  featureName: 'Anchor positioning',
  status: 'newly',
  previousStatus: null,
  upstreamVersion: '3.34.2',
  changedAt: '2026-07-19T06:00:00.000Z',
} as const;

const SUMMARIZED_ARTICLE = {
  id: 10,
  title: 'AI が要約した記事',
  url: 'https://example.com/a',
  publishedAt: '2026-07-18T09:00:00.000Z',
  imageUrl: 'https://example.com/a.png',
  sourceTitle: 'Example & Blog',
};
const DESCRIBED_ARTICLE = {
  id: 11,
  title: '説明だけの記事',
  url: 'https://example.com/b?x=1&y=2',
  publishedAt: '2026-07-17T09:00:00.000Z',
  imageUrl: null,
  sourceTitle: 'Example & Blog',
};
const BARE_ARTICLE = {
  id: 12,
  title: '説明も要約も無い記事',
  url: 'https://example.com/c',
  publishedAt: '2026-07-16T09:00:00.000Z',
  imageUrl: null,
  sourceTitle: 'Example & Blog',
};

const PUSH_LOG = {
  id: 5,
  kind: 'readings_updated',
  title: 'Readings を更新しました',
  body: '3件の記事を追加しました',
  url: 'https://k8o.me/reading-list',
  sentAt: '2026-07-19T00:05:00.000Z',
} as const;

describe('公開 API', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(findPublishedBlogId).mockResolvedValue(7);
    vi.mocked(incrementBlogView).mockResolvedValue();
    vi.mocked(incrementBlogViewDaily).mockResolvedValue();
    vi.mocked(insertBlogFeedback).mockResolvedValue();
    vi.mocked(insertInquiry).mockResolvedValue();
    vi.mocked(insertSubscription).mockResolvedValue();
    vi.mocked(deleteSubscription).mockResolvedValue();
    vi.mocked(insertReports).mockResolvedValue();
    vi.mocked(findActiveDataset).mockResolvedValue(ACTIVE_DATASET);
    vi.mocked(findRecentFeatureChanges).mockResolvedValue([FEATURE_CHANGE]);
    vi.mocked(findRecentArticles).mockResolvedValue([
      SUMMARIZED_ARTICLE,
      DESCRIBED_ARTICLE,
      BARE_ARTICLE,
    ]);
    vi.mocked(findPublicPushLogsSince).mockResolvedValue([PUSH_LOG]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const CSP_REPORT = {
    age: 12,
    type: 'csp-violation',
    url: 'https://k8o.me/blog/media-pseudos',
    user_agent: 'Mozilla/5.0',
    body: {
      documentURL: 'https://k8o.me/blog/media-pseudos',
      effectiveDirective: 'connect-src',
      blockedURL: 'https://evil.example/collect',
    },
  };

  const NOOP_RUN = {
    createdAt: '2026-07-19T06:00:00.000Z',
    result: 'noop',
    trigger: 'cron',
  } as const;

  // 読む件数を減らしても気づけるよう、固定の配列ではなく、渡された件数だけを新しい順に返す
  const stubRuns = (runs: SyncRunSummary[]) =>
    vi
      .mocked(findRecentSyncRuns)
      .mockImplementation((limit) => Promise.resolve(runs.slice(0, limit)));

  const DIGESTS: Awaited<ReturnType<typeof findDigestsSince>> = [
    {
      date: '2026-07-18',
      overview: 'CSS の話が中心の日。',
      picks: [],
      topics: [
        { kind: 'explainer', headline: 'CSS の解説が出た', articleIds: [10] },
      ],
      createdAt: '2026-07-19T00:05:00.000Z',
    },
    {
      date: '2026-07-17',
      overview: 'ブラウザの <更新> が中心の日。',
      picks: [{ articleId: 11, reason: '書き方が変わる' }],
      topics: [],
      createdAt: '2026-07-18T00:05:00.000Z',
    },
  ];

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
          expect(res.headers.get('access-control-allow-methods')).toBe(
            'POST,DELETE',
          );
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

    describe('POST /public/blogs/:slug/views', () => {
      it('公開済みの記事を数えて 204 を返し、Origin を許可する', async () => {
        const res = await post(VIEWS_PATH, { Origin: ORIGIN });

        expect(res.status).toBe(204);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        expect(findPublishedBlogId).toHaveBeenCalledWith('media-pseudos');
        expect(incrementBlogView).toHaveBeenCalledWith(7);
      });
    });

    describe('POST /public/inquiries', () => {
      it('お問い合わせを保存して 204 を返す', async () => {
        const res = await sendJson('/public/inquiries', {
          message: '質問です',
        });

        expect(res.status).toBe(204);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        expect(insertInquiry).toHaveBeenCalledWith('質問です');
      });

      it('JSON のプリフライトに Content-Type を許可して答える', async () => {
        const res = await app.request('/public/inquiries', {
          method: 'OPTIONS',
          headers: {
            Origin: ORIGIN,
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type',
          },
        });

        expect(res.status).toBe(204);
        expect(res.headers.get('access-control-allow-headers')).toMatch(
          /content-type/iu,
        );
      });
    });

    describe('POST /public/blogs/:slug/feedback', () => {
      const FEEDBACK_PATH = '/public/blogs/media-pseudos/feedback';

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

    describe('/public/push-subscriptions', () => {
      const PATH = '/public/push-subscriptions';

      it('購読を endpoint のホストと一緒に保存する', async () => {
        const res = await sendJson(PATH, {
          endpoint: ENDPOINT,
          keys: { p256dh: P256DH, auth: AUTH },
        });

        expect(res.status).toBe(204);
        expect(insertSubscription).toHaveBeenCalledWith({
          endpoint: ENDPOINT,
          endpointHost: 'fcm.googleapis.com',
          p256dh: P256DH,
          auth: AUTH,
        });
      });

      it('DELETE は endpoint と auth が一致する購読を消す', async () => {
        const res = await sendJson(
          PATH,
          { endpoint: ENDPOINT, auth: AUTH },
          { method: 'DELETE' },
        );

        expect(res.status).toBe(204);
        expect(deleteSubscription).toHaveBeenCalledWith(ENDPOINT, AUTH);
      });

      it('DELETE のプリフライトにメソッドを許可して答える', async () => {
        const res = await app.request(PATH, {
          method: 'OPTIONS',
          headers: {
            Origin: ORIGIN,
            'Access-Control-Request-Method': 'DELETE',
            'Access-Control-Request-Headers': 'content-type',
          },
        });

        expect(res.status).toBe(204);
        expect(res.headers.get('access-control-allow-methods')).toMatch(
          /DELETE/u,
        );
      });
    });

    describe('POST /public/reports', () => {
      const PATH = '/public/reports';

      // ブラウザの Reporting API が送る形（Origin は Chromium 134 より前だと付かない）
      const sendReports = (
        body: unknown,
        headers: Record<string, string> = {},
      ) =>
        Promise.resolve(
          app.request(PATH, {
            method: 'POST',
            headers: { 'Content-Type': 'application/reports+json', ...headers },
            body: JSON.stringify(body),
          }),
        );

      it('Chromium と同じ形のプリフライトに、Origin と Content-Type を許可して答える', async () => {
        const res = await app.request(PATH, {
          method: 'OPTIONS',
          headers: {
            Origin: ORIGIN,
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type',
          },
        });

        expect(res.status).toBe(204);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        expect(res.headers.get('access-control-allow-headers')).toMatch(
          /content-type/iu,
        );
      });

      it('application/reports+json のレポートを、種別・URL・本文だけ保存して 204 を返す', async () => {
        const res = await sendReports([CSP_REPORT], { Origin: ORIGIN });

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledWith([
          {
            type: 'csp-violation',
            url: 'https://k8o.me/blog/media-pseudos',
            body: CSP_REPORT.body,
          },
        ]);
      });

      it('Origin の無いレポートも受ける', async () => {
        const res = await sendReports([CSP_REPORT]);

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledOnce();
      });

      it('main のクライアントのエラーを application/json で受ける', async () => {
        const res = await sendJson(PATH, [
          {
            type: 'client-error',
            age: 0,
            url: 'https://k8o.me/',
            user_agent: 'Mozilla/5.0',
            body: { name: 'TypeError', message: 'x is undefined' },
          },
        ]);

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledWith([
          {
            type: 'client-error',
            url: 'https://k8o.me/',
            body: { name: 'TypeError', message: 'x is undefined' },
          },
        ]);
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

    describe('GET /public/browser-support', () => {
      const PATH = '/public/browser-support';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
      });

      it('いまの時刻で選んだ機能と、直近30日の更新を返す', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          dataset: {
            upstreamVersion: '3.34.2',
            ingestedAt: '2026-07-19T06:00:00.000Z',
          },
          features: [ANCHOR_POSITIONING, GRID],
          recentChanges: [FEATURE_CHANGE],
          generatedAt: '2026-07-20T00:00:00.000Z',
        });
        expect(findRecentFeatureChanges).toHaveBeenCalledWith(
          '2026-06-20T00:00:00.000Z',
          100,
        );
      });

      it('CDN に1時間持たせ、DB が落ちても古い値を返させる', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
      });
    });

    describe('GET /public/browser-support/recent-changes', () => {
      const PATH = '/public/browser-support/recent-changes';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
      });

      it('直近30日の更新だけを返し、機能の一覧は読まない', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          recentChanges: [FEATURE_CHANGE],
        });
        expect(findRecentFeatureChanges).toHaveBeenCalledWith(
          '2026-06-20T00:00:00.000Z',
          100,
        );
        expect(findActiveDataset).not.toHaveBeenCalled();
      });

      it('CDN に1時間持たせ、DB が落ちても古い値を返させる', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
      });
    });

    describe('GET /public/browser-support/features/:featureId', () => {
      const PATH = '/public/browser-support/features';

      it('機能の状態を返す', async () => {
        const res = await app.request(`${PATH}/grid`);

        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
        await expect(res.json()).resolves.toStrictEqual({ feature: GRID });
      });

      it('旧い ID は redirects で今の機能に解決する', async () => {
        const res = await app.request(`${PATH}/old-grid`);

        await expect(res.json()).resolves.toStrictEqual({ feature: GRID });
      });
    });

    describe('GET /public/browser-support/health', () => {
      const PATH = '/public/browser-support/health';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T09:00:00.000Z'));
        stubRuns([NOOP_RUN]);
      });

      it('同期が30時間以内に成功し、active のデータがあれば、ok と active のフロアを 200 で返す', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          status: 'ok',
          dataset: {
            upstreamVersion: '3.34.2',
            ingestedAt: '2026-07-19T06:00:00.000Z',
            minVersions: { chrome: '120' },
          },
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
          lastRun: NOOP_RUN,
        });
      });

      it('監視がいつも今の状態を読めるよう、CDN にもブラウザにも持たせない', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe('no-store');
        expect(res.headers.get('access-control-allow-origin')).toBe('*');
      });

      it('最後の run から続けて失敗していても、それより前の成功を心拍として数える', async () => {
        const cronFailedRun = {
          createdAt: '2026-07-20T06:00:00.000Z',
          result: 'fetch_failed',
          trigger: 'cron',
        } as const;
        const manualFailedRun = {
          createdAt: '2026-07-19T12:00:00.000Z',
          result: 'validation_failed',
          trigger: 'manual',
        } as const;
        stubRuns([cronFailedRun, manualFailedRun, NOOP_RUN]);

        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toMatchObject({
          status: 'ok',
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
          lastRun: cronFailedRun,
        });
      });

      it.each(['applied', 'skipped_major'] as const)(
        '%s の run も心拍として数える',
        async (result) => {
          stubRuns([{ ...NOOP_RUN, result }]);

          const res = await app.request(PATH);

          expect(res.status).toBe(200);
        },
      );
    });

    describe('GET /public/reading-list', () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findDigestsSince).mockResolvedValue([]);
      });

      it('直近90日の記事を、日ごとのまとめに入れて新しい日から返す', async () => {
        vi.mocked(findDigestsSince).mockResolvedValue([
          {
            date: '2026-07-18',
            overview: 'CSS の話が中心の日。',
            picks: [{ articleId: 10, reason: '書き方が変わる。' }],
            topics: [],
            createdAt: '2026-07-19T00:05:00.000Z',
          },
        ]);

        const res = await app.request('/public/reading-list');

        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
        await expect(res.json()).resolves.toStrictEqual({
          days: [
            {
              date: '2026-07-18',
              articleCount: 1,
              overview: 'CSS の話が中心の日。',
              picks: [
                { article: SUMMARIZED_ARTICLE, reason: '書き方が変わる。' },
              ],
              topics: [],
              remainingArticles: [],
            },
            {
              date: '2026-07-17',
              articleCount: 1,
              overview: null,
              picks: [],
              topics: [],
              remainingArticles: [DESCRIBED_ARTICLE],
            },
            {
              date: '2026-07-16',
              articleCount: 1,
              overview: null,
              picks: [],
              topics: [],
              remainingArticles: [BARE_ARTICLE],
            },
          ],
        });
        expect(findRecentArticles).toHaveBeenCalledWith(
          '2026-04-21T00:00:00.000Z',
        );
      });

      it('本文から作った ETag を付ける', async () => {
        const res = await app.request('/public/reading-list');

        expect(res.headers.get('etag')).toMatch(/^"[0-9a-f]{40}"$/u);
      });

      it('同じ ETag の If-None-Match には、本文を送らずに 304 を返し、Cache-Control と ETag を保つ', async () => {
        const etag = await readingListEtag();

        const res = await app.request('/public/reading-list', {
          headers: { 'If-None-Match': etag },
        });

        expect(res.status).toBe(304);
        await expect(res.text()).resolves.toBe('');
        expect(res.headers.get('etag')).toBe(etag);
        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
      });
    });

    describe('GET /public/reading-list/summaries', () => {
      const PATH = '/public/reading-list/summaries';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findArticleSummaries).mockResolvedValue([
          { id: 10, summary: '要約 <b>' },
        ]);
      });

      it('一覧と同じ直近90日の記事の要約を、記事の id を添えて返す', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          summaries: [{ id: 10, summary: '要約 <b>' }],
        });
        expect(findArticleSummaries).toHaveBeenCalledWith(
          '2026-04-21T00:00:00.000Z',
        );
      });

      it('CDN に1時間持たせ、本文から作った ETag を付ける', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
        expect(res.headers.get('etag')).toMatch(/^"[0-9a-f]{40}"$/u);
      });
    });

    describe('GET /public/reading-list/latest', () => {
      const PATH = '/public/reading-list/latest';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findLatestDigestBetween).mockResolvedValue({
          date: '2026-07-17',
          overview: 'ブラウザの説明の日。',
          picks: [{ articleId: 11, reason: '仕様が固まった。' }],
          topics: [],
        });
      });

      it('まとめのある最新の日を、記事の画像まで含めて返す', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          day: {
            date: '2026-07-17',
            articleCount: 1,
            overview: 'ブラウザの説明の日。',
            picks: [{ article: DESCRIBED_ARTICLE, reason: '仕様が固まった。' }],
            topics: [],
            remainingArticles: [],
          },
        });
      });

      it('GET /public/reading-list の同じ日と同じ値を返す', async () => {
        vi.mocked(findDigestsSince).mockResolvedValue([
          {
            date: '2026-07-17',
            overview: 'ブラウザの説明の日。',
            picks: [{ articleId: 11, reason: '仕様が固まった。' }],
            topics: [],
            createdAt: '2026-07-18T00:05:00.000Z',
          },
        ]);
        const list = await (await app.request('/public/reading-list')).json();

        const res = await app.request(PATH);

        await expect(res.json()).resolves.toStrictEqual({
          day: list.days.find(
            ({ date }: { date: string }) => date === '2026-07-17',
          ),
        });
      });

      it('直近90日の出した日のまとめから選び、その日の始まり（日本時間）からの記事を読む', async () => {
        await app.request(PATH);

        expect(findLatestDigestBetween).toHaveBeenCalledWith(
          '2026-04-21',
          '2026-07-20',
        );
        expect(findRecentArticles).toHaveBeenCalledWith(
          '2026-07-16T15:00:00.000Z',
        );
      });

      it('CDN に1時間持たせ、本文から作った ETag を付ける', async () => {
        const res = await app.request(PATH);

        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
        expect(res.headers.get('etag')).toMatch(/^"[0-9a-f]{40}"$/u);
      });
    });

    describe('GET /public/reading-list/feed', () => {
      const PATH = '/public/reading-list/feed';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findDigestsSince).mockResolvedValue(DIGESTS);
      });

      it('まとめのある日を 1 日 1 件の HTML にし、self を k8o.me の URL にした RSS で返す', async () => {
        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toBe(
          'application/rss+xml; charset=utf-8',
        );
        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
        await expect(res.text()).resolves.toBe(
          '<?xml version="1.0" encoding="UTF-8"?>' +
            '<rss xmlns:atom="http://www.w3.org/2005/Atom" version="2.0">' +
            '<channel>' +
            '<title>k8o Readings</title>' +
            '<description>AIとWebフロントエンドまわりの記事を、日ごとにまとめています。</description>' +
            '<link>https://k8o.me/reading-list</link>' +
            '<atom:link href="https://k8o.me/reading-list/feed" rel="self" type="application/rss+xml"/>' +
            '<language>ja</language>' +
            '<item>' +
            '<title>7月18日(土)のReadings</title>' +
            '<description>' +
            '&lt;p&gt;CSS の話が中心の日。&lt;/p&gt;' +
            '&lt;h3&gt;話題&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;CSS の解説が出た（1件）&lt;/li&gt;&lt;/ul&gt;' +
            '&lt;p&gt;まとめはClaudeが書いています。&lt;/p&gt;' +
            '</description>' +
            '<link>https://k8o.me/reading-list#2026-07-18</link>' +
            '<guid isPermaLink="false">https://k8o.me/reading-list#2026-07-18</guid>' +
            '<pubDate>Sun, 19 Jul 2026 00:05:00 GMT</pubDate>' +
            '</item>' +
            '<item>' +
            '<title>7月17日(金)のReadings</title>' +
            '<description>' +
            '&lt;p&gt;ブラウザの &amp;lt;更新&amp;gt; が中心の日。&lt;/p&gt;' +
            '&lt;h3&gt;注目の記事&lt;/h3&gt;&lt;ul&gt;' +
            '&lt;li&gt;&lt;a href=&quot;https://example.com/b?x=1&amp;amp;y=2&quot;&gt;説明だけの記事&lt;/a&gt;（Example &amp;amp; Blog）&lt;br&gt;書き方が変わる&lt;/li&gt;' +
            '&lt;/ul&gt;' +
            '&lt;p&gt;まとめはClaudeが書いています。&lt;/p&gt;' +
            '</description>' +
            '<link>https://k8o.me/reading-list#2026-07-17</link>' +
            '<guid isPermaLink="false">https://k8o.me/reading-list#2026-07-17</guid>' +
            '<pubDate>Sat, 18 Jul 2026 00:05:00 GMT</pubDate>' +
            '</item>' +
            '</channel>' +
            '</rss>',
        );
        expect(findRecentArticles).toHaveBeenCalledWith(
          '2026-04-21T00:00:00.000Z',
        );
        expect(findDigestsSince).toHaveBeenCalledWith('2026-04-21');
      });

      it('同じ ETag の If-None-Match には、本文を送らずに 304 を返し、Cache-Control と ETag を保つ', async () => {
        const etag = String((await app.request(PATH)).headers.get('etag'));

        const res = await app.request(PATH, {
          headers: { 'If-None-Match': etag },
        });

        expect(etag).toMatch(/^"[0-9a-f]{40}"$/u);
        expect(res.status).toBe(304);
        await expect(res.text()).resolves.toBe('');
        expect(res.headers.get('etag')).toBe(etag);
        expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
      });
    });

    describe('GET /public/push-logs', () => {
      it('直近2週間の通知の履歴を返し、CDN に10分置く', async () => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));

        const res = await app.request('/public/push-logs');

        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toBe(
          'public, max-age=60, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400',
        );
        await expect(res.json()).resolves.toStrictEqual({ logs: [PUSH_LOG] });
        expect(findPublicPushLogsSince).toHaveBeenCalledWith(
          '2026-07-06T00:00:00.000Z',
        );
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
          expect(incrementBlogView).not.toHaveBeenCalled();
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

    describe('POST /public/inquiries', () => {
      it.each([
        ['message が空', { message: '' }],
        ['message が 256字', { message: 'あ'.repeat(256) }],
        ['message が絵文字 256 個', { message: '👍'.repeat(256) }],
        ['message が無い', {}],
        ['message が null', { message: null }],
        ['message が数', { message: 1 }],
        ['本文が null', null],
        ['本文が配列', ['質問です']],
      ])(
        '形の違うお問い合わせは 400 にして保存しない（%s）',
        async (_, body) => {
          const res = await sendJson('/public/inquiries', body);

          expect(res.status).toBe(400);
          await expect(res.json()).resolves.toStrictEqual({
            ok: false,
            error: 'invalid_request',
          });
          expect(insertInquiry).not.toHaveBeenCalled();
        },
      );

      it('Content-Type が JSON でなければ、本文が正しい JSON でも 400 にして保存しない', async () => {
        const res = await app.request('/public/inquiries', {
          method: 'POST',
          headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' },
          body: JSON.stringify({ message: 'hi' }),
        });

        expect(res.status).toBe(400);
        expect(insertInquiry).not.toHaveBeenCalled();
      });

      it('壊れた JSON は 400 の invalid_request にして保存しない', async () => {
        const res = await app.request('/public/inquiries', {
          method: 'POST',
          headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
          body: '{"message":',
        });

        expect(res.status).toBe(400);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_request',
        });
        expect(insertInquiry).not.toHaveBeenCalled();
      });

      it('許可していない Origin からのフォームと同じ形の POST は 403 にする', async () => {
        const res = await app.request('/public/inquiries', {
          method: 'POST',
          headers: {
            Origin: 'https://evil.example',
            'Content-Type': 'text/plain',
          },
          body: JSON.stringify({ message: 'hi' }),
        });

        expect(res.status).toBe(403);
        expect(insertInquiry).not.toHaveBeenCalled();
      });
    });

    describe('POST /public/blogs/:slug/feedback', () => {
      const FEEDBACK_PATH = '/public/blogs/media-pseudos/feedback';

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

    describe('/public/push-subscriptions', () => {
      const PATH = '/public/push-subscriptions';

      it.each([
        [
          'Push サービスでない',
          'https://evil.example/push',
          'endpoint_not_allowed',
        ],
        [
          'https でない',
          'http://fcm.googleapis.com/fcm/send/abc',
          'endpoint_not_allowed',
        ],
      ])('%s endpoint は保存しない', async (_, endpoint, error) => {
        const res = await sendJson(PATH, {
          endpoint,
          keys: { p256dh: P256DH, auth: AUTH },
        });

        expect(res.status).toBe(400);
        await expect(res.json()).resolves.toStrictEqual({ ok: false, error });
        expect(insertSubscription).not.toHaveBeenCalled();
      });

      it('鍵の形が正しくなければ保存しない', async () => {
        const res = await sendJson(PATH, {
          endpoint: ENDPOINT,
          keys: { p256dh: AUTH, auth: AUTH },
        });

        expect(res.status).toBe(400);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_keys',
        });
      });

      it('長さが合っていても P-256 の点として読めない鍵は保存しない', async () => {
        const res = await sendJson(PATH, {
          endpoint: ENDPOINT,
          keys: {
            p256dh: Buffer.concat([
              Buffer.from([0x04]),
              Buffer.alloc(64),
            ]).toString('base64url'),
            auth: AUTH,
          },
        });

        expect(res.status).toBe(400);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_keys',
        });
        expect(insertSubscription).not.toHaveBeenCalled();
      });

      it('長すぎる endpoint は、許可したホストでも形の誤りとして保存しない', async () => {
        const res = await sendJson(PATH, {
          endpoint: `${ENDPOINT}${'a'.repeat(2048)}`,
          keys: { p256dh: P256DH, auth: AUTH },
        });

        expect(res.status).toBe(400);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_request',
        });
      });

      it('endpoint と鍵の両方が誤っていれば、先に endpoint を確かめる', async () => {
        const res = await sendJson(PATH, {
          endpoint: 'https://evil.example/push',
          keys: { p256dh: AUTH, auth: AUTH },
        });

        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'endpoint_not_allowed',
        });
      });

      const KEYS = { p256dh: P256DH, auth: AUTH };

      it.each([
        ['endpoint が無い', { keys: KEYS }],
        ['endpoint が null', { endpoint: null, keys: KEYS }],
        ['endpoint が空', { endpoint: '', keys: KEYS }],
        ['keys が無い', { endpoint: ENDPOINT }],
        ['keys が null', { endpoint: ENDPOINT, keys: null }],
        ['p256dh が無い', { endpoint: ENDPOINT, keys: { auth: AUTH } }],
        ['p256dh が空', { endpoint: ENDPOINT, keys: { ...KEYS, p256dh: '' } }],
        ['auth が null', { endpoint: ENDPOINT, keys: { ...KEYS, auth: null } }],
        [
          'auth が 257字',
          { endpoint: ENDPOINT, keys: { ...KEYS, auth: 'a'.repeat(257) } },
        ],
        ['本文が null', null],
      ])(
        '形の違う購読は、endpoint や鍵の中身を確かめる前に断る（%s）',
        async (_, body) => {
          const res = await sendJson(PATH, body);

          expect(res.status).toBe(400);
          await expect(res.json()).resolves.toStrictEqual({
            ok: false,
            error: 'invalid_request',
          });
          expect(insertSubscription).not.toHaveBeenCalled();
        },
      );

      it.each([
        ['auth が無い', { endpoint: ENDPOINT }],
        ['auth が null', { endpoint: ENDPOINT, auth: null }],
        ['auth が空', { endpoint: ENDPOINT, auth: '' }],
        ['auth が 257字', { endpoint: ENDPOINT, auth: 'a'.repeat(257) }],
        ['endpoint が無い', { auth: AUTH }],
        ['endpoint が空', { endpoint: '', auth: AUTH }],
        ['endpoint が 2049字', { endpoint: 'a'.repeat(2049), auth: AUTH }],
        ['本文が null', null],
      ])('DELETE の形が違えば 400 にして消さない（%s）', async (_, body) => {
        const res = await sendJson(PATH, body, { method: 'DELETE' });

        expect(res.status).toBe(400);
        await expect(res.json()).resolves.toStrictEqual({
          ok: false,
          error: 'invalid_request',
        });
        expect(deleteSubscription).not.toHaveBeenCalled();
      });
    });

    describe('POST /public/reports', () => {
      const PATH = '/public/reports';

      // ブラウザの Reporting API が送る形（Origin は Chromium 134 より前だと付かない）
      const sendReports = (
        body: unknown,
        headers: Record<string, string> = {},
      ) =>
        Promise.resolve(
          app.request(PATH, {
            method: 'POST',
            headers: { 'Content-Type': 'application/reports+json', ...headers },
            body: JSON.stringify(body),
          }),
        );

      it('許可していない Origin のプリフライトには、Origin を許可しない', async () => {
        const res = await app.request(PATH, {
          method: 'OPTIONS',
          headers: {
            Origin: 'https://evil.example',
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type',
          },
        });

        expect(res.headers.get('access-control-allow-origin')).toBeNull();
      });

      it.each([
        ['type の無い', { type: undefined }],
        ['age の無い', { age: undefined }],
        ['url の無い', { url: undefined }],
        ['url が null の', { url: null }],
        ['user_agent の無い', { user_agent: undefined }],
        ['body の無い', { body: undefined }],
        ['body が null の', { body: null }],
        ['body が配列の', { body: [] }],
      ])('%sレポートは 400 にして保存しない', async (_, broken) => {
        const res = await sendReports([{ ...CSP_REPORT, ...broken }]);

        expect(res.status).toBe(400);
        expect(insertReports).not.toHaveBeenCalled();
      });

      it('1 件でも形が違えば、ほかのレポートも保存しない', async () => {
        const res = await sendReports([CSP_REPORT, null]);

        expect(res.status).toBe(400);
        expect(insertReports).not.toHaveBeenCalled();
      });

      // Safari は CSP 違反を application/csp-report で送る。JSON 系の Content-Type でないので本文を読まない
      it('application/csp-report は本文を読まずに 400 にして保存しない', async () => {
        const res = await app.request(PATH, {
          method: 'POST',
          headers: {
            Origin: ORIGIN,
            'Content-Type': 'application/csp-report',
          },
          body: JSON.stringify({
            type: 'csp-violation',
            url: CSP_REPORT.url,
            body: CSP_REPORT.body,
          }),
        });

        expect(res.status).toBe(400);
        expect(insertReports).not.toHaveBeenCalled();
      });

      it('64KB を超える本文は 413 にして保存しない', async () => {
        const res = await sendReports([
          { ...CSP_REPORT, body: { sample: 'a'.repeat(64 * 1024) } },
        ]);

        expect(res.status).toBe(413);
        expect(insertReports).not.toHaveBeenCalled();
      });

      it.each([
        ['type が 65 字の', { type: 'a'.repeat(65) }],
        ['url が 2049 字の', { url: `https://k8o.me/${'a'.repeat(2034)}` }],
        ['user_agent が 513 字の', { user_agent: 'a'.repeat(513) }],
        [
          'body が JSON で 8193 字の',
          { body: { sample: 'a'.repeat(8193 - '{"sample":""}'.length) } },
        ],
      ])(
        '%sレポートは捨て、ほかのレポートだけを保存して 204 を返す',
        async (_, override) => {
          const res = await sendReports([
            { ...CSP_REPORT, ...override },
            CSP_REPORT,
          ]);

          expect(res.status).toBe(204);
          expect(insertReports).toHaveBeenCalledWith([
            {
              type: CSP_REPORT.type,
              url: CSP_REPORT.url,
              body: CSP_REPORT.body,
            },
          ]);
        },
      );

      it('51 件を送ったら、先頭の 50 件だけを保存して 204 を返す', async () => {
        const reports = Array.from({ length: 51 }, (_, i) => ({
          ...CSP_REPORT,
          url: `https://k8o.me/${i}`,
        }));

        const res = await sendReports(reports);

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledWith(
          reports.slice(0, 50).map(({ type, url, body }) => ({
            type,
            url,
            body,
          })),
        );
      });

      it('すべてが上限を超えていても 204 を返し、何も保存しない', async () => {
        const res = await sendReports([
          { ...CSP_REPORT, type: 'a'.repeat(65) },
        ]);

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledWith([]);
      });

      it.each([
        ['レポートそのもの', CSP_REPORT],
        ['null', null],
      ])('本文が配列でなく%sなら 400 にして保存しない', async (_, body) => {
        const res = await sendReports(body);

        expect(res.status).toBe(400);
        expect(insertReports).not.toHaveBeenCalled();
      });

      // 410 はブラウザに送り先を消させるので返さない。保存の失敗は送り直してもらう
      it('保存に失敗したら 500 を返す', async () => {
        vi.mocked(insertReports).mockRejectedValue(new Error('db down'));

        const res = await sendReports([CSP_REPORT]);

        expect(res.status).toBe(500);
      });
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
          const res = await app.request(path, { method });

          expect(res.status).toBe(400);
          expect(res.headers.get('cache-control')).toBe('no-store');
          expect(findActiveDataset).not.toHaveBeenCalled();
          expect(findRecentFeatureChanges).not.toHaveBeenCalled();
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
        vi.mocked(findActiveDataset).mockRejectedValue(new Error('db secret'));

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

    describe('GET /public/browser-support/features/:featureId', () => {
      const PATH = '/public/browser-support/features';

      it.each([
        ['データに無い ID', 'unknown-feature', ACTIVE_DATASET],
        ['同期前の', 'grid', null],
      ])(
        '%sは 404 を返し、200 と同じだけキャッシュさせる',
        async (_, featureId, active) => {
          vi.mocked(findActiveDataset).mockResolvedValue(active);

          const res = await app.request(`${PATH}/${featureId}`);

          expect(res.status).toBe(404);
          expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
          await expect(res.json()).resolves.toStrictEqual({
            ok: false,
            error: 'not_found',
          });
        },
      );

      it.each([
        ['大文字を含む', 'Grid'],
        ['_ を含む', 'a_b'],
        ['ASCII でない', encodeURIComponent('あ')],
        ['101字の', 'a'.repeat(101)],
      ])(
        '%s ID は DB を読まずに 400 を返し、キャッシュさせない',
        async (_, featureId) => {
          const res = await app.request(`${PATH}/${featureId}`);

          expect(res.status).toBe(400);
          expect(res.headers.get('cache-control')).toBe('no-store');
          expect(findActiveDataset).not.toHaveBeenCalled();
          await expect(res.json()).resolves.toStrictEqual({
            ok: false,
            error: 'invalid_request',
          });
        },
      );
    });

    describe('GET /public/browser-support/health', () => {
      const PATH = '/public/browser-support/health';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T09:00:00.000Z'));
        stubRuns([NOOP_RUN]);
      });

      it('最後の成功から30時間たったら、stale を 503 で返し、キャッシュさせない', async () => {
        vi.setSystemTime(new Date('2026-07-20T12:00:00.000Z'));

        const res = await app.request(PATH);

        expect(res.status).toBe(503);
        expect(res.headers.get('cache-control')).toBe('no-store');
        await expect(res.json()).resolves.toMatchObject({
          status: 'stale',
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
        });
      });

      it.each(['fetch_failed', 'validation_failed', 'db_failed'] as const)(
        '直近の run が %s だけなら、stale を 503 で返す',
        async (result) => {
          stubRuns([{ ...NOOP_RUN, result }]);

          const res = await app.request(PATH);

          expect(res.status).toBe(503);
          await expect(res.json()).resolves.toMatchObject({
            status: 'stale',
            lastSuccessAt: null,
          });
        },
      );

      it('同期が生きていても active のデータが無ければ、stale を 503 で返し、フロアは null にする', async () => {
        vi.mocked(findActiveDataset).mockResolvedValue(null);

        const res = await app.request(PATH);

        expect(res.status).toBe(503);
        await expect(res.json()).resolves.toStrictEqual({
          status: 'stale',
          dataset: null,
          lastSuccessAt: '2026-07-19T06:00:00.000Z',
          lastRun: NOOP_RUN,
        });
      });

      it.each([
        ['active のデータ', findActiveDataset],
        ['同期の履歴', findRecentSyncRuns],
      ] as const)(
        '%sを DB から読めなければ、中身を出さずに degraded を 503 で返し、キャッシュさせない',
        async (_, read) => {
          vi.mocked(read).mockRejectedValue(new Error('db secret'));

          const res = await app.request(PATH);

          expect(res.status).toBe(503);
          expect(res.headers.get('cache-control')).toBe('no-store');
          await expect(res.json()).resolves.toStrictEqual({
            status: 'degraded',
            dataset: null,
            lastSuccessAt: null,
            lastRun: null,
          });
        },
      );
    });

    describe('GET /public/reading-list', () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findDigestsSince).mockResolvedValue([]);
      });

      it('記事が変わると ETag も変わり、前の ETag の If-None-Match には本文を返す', async () => {
        const etag = await readingListEtag();
        vi.mocked(findRecentArticles).mockResolvedValue([SUMMARIZED_ARTICLE]);

        const res = await app.request('/public/reading-list', {
          headers: { 'If-None-Match': etag },
        });

        expect(res.status).toBe(200);
        expect(res.headers.get('etag')).not.toBe(etag);
        await expect(res.json()).resolves.toStrictEqual({
          days: [
            {
              date: '2026-07-18',
              articleCount: 1,
              overview: null,
              picks: [],
              topics: [],
              remainingArticles: [SUMMARIZED_ARTICLE],
            },
          ],
        });
      });

      it('query 付きの GET は、フィードと違って戻さずに 400 を返す', async () => {
        const res = await app.request('/public/reading-list?v=1');

        expect(res.status).toBe(400);
        expect(findRecentArticles).not.toHaveBeenCalled();
      });
    });

    describe('GET /public/reading-list/feed', () => {
      const PATH = '/public/reading-list/feed';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findDigestsSince).mockResolvedValue(DIGESTS);
      });

      it('まとめが変わると、前の ETag の If-None-Match にも本文を返す', async () => {
        const etag = String((await app.request(PATH)).headers.get('etag'));
        vi.mocked(findDigestsSince).mockResolvedValue(DIGESTS.slice(0, 1));

        const res = await app.request(PATH, {
          headers: { 'If-None-Match': etag },
        });

        expect(res.status).toBe(200);
        expect(res.headers.get('etag')).not.toBe(etag);
        await expect(res.text()).resolves.not.toContain(
          '<title>7月17日(金)のReadings</title>',
        );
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

      it('本文の上限を超えたら 413 を返す', async () => {
        const res = await app.request(VIEWS_PATH, {
          method: 'POST',
          headers: { Origin: ORIGIN, 'Content-Type': 'text/plain' },
          body: 'a'.repeat(64 * 1024 + 1),
        });

        expect(res.status).toBe(413);
        expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
        expect(incrementBlogView).not.toHaveBeenCalled();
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

    describe('POST /public/inquiries', () => {
      // 絵文字は JavaScript の length では 2 字になる
      it.each(['あ', '👍'])(
        '255字ちょうどは受け付ける（%s を並べたもの）',
        async (character) => {
          const message = character.repeat(255);

          const res = await sendJson('/public/inquiries', { message });

          expect(res.status).toBe(204);
          expect(insertInquiry).toHaveBeenCalledWith(message);
        },
      );

      it('空白だけや改行を含むお問い合わせも、削らずに保存する', async () => {
        const res = await sendJson('/public/inquiries', { message: ' \n' });

        expect(res.status).toBe(204);
        expect(insertInquiry).toHaveBeenCalledWith(' \n');
      });
    });

    describe('/public/push-subscriptions', () => {
      it('DELETE は、2048字の endpoint と 256字の auth まで受け付ける', async () => {
        const endpoint = 'a'.repeat(2048);
        const auth = 'a'.repeat(256);

        const res = await sendJson(
          '/public/push-subscriptions',
          { endpoint, auth },
          { method: 'DELETE' },
        );

        expect(res.status).toBe(204);
        expect(deleteSubscription).toHaveBeenCalledWith(endpoint, auth);
      });
    });

    describe('POST /public/blogs/:slug/feedback', () => {
      const FEEDBACK_PATH = '/public/blogs/media-pseudos/feedback';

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

    describe('POST /public/reports', () => {
      const PATH = '/public/reports';

      // ブラウザの Reporting API が送る形（Origin は Chromium 134 より前だと付かない）
      const sendReports = (
        body: unknown,
        headers: Record<string, string> = {},
      ) =>
        Promise.resolve(
          app.request(PATH, {
            method: 'POST',
            headers: { 'Content-Type': 'application/reports+json', ...headers },
            body: JSON.stringify(body),
          }),
        );

      it('空の配列は 204 を返す', async () => {
        const res = await sendReports([]);

        expect(res.status).toBe(204);
      });

      it('空の項目と、body の中の null はそのまま保存する', async () => {
        const report = {
          ...CSP_REPORT,
          type: '',
          url: '',
          user_agent: '',
          body: { sample: null },
        };

        const res = await sendReports([report, { ...report, body: {} }]);

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledWith([
          { type: '', url: '', body: { sample: null } },
          { type: '', url: '', body: {} },
        ]);
      });

      it('どの項目も上限ちょうどのレポートは保存する', async () => {
        const report = {
          ...CSP_REPORT,
          type: 'a'.repeat(64),
          url: `https://k8o.me/${'a'.repeat(2033)}`,
          user_agent: 'a'.repeat(512),
          body: { sample: 'a'.repeat(8192 - '{"sample":""}'.length) },
        };

        const res = await sendReports([report]);

        expect(res.status).toBe(204);
        expect(insertReports).toHaveBeenCalledWith([
          { type: report.type, url: report.url, body: report.body },
        ]);
      });
    });

    describe('GET /public/browser-support', () => {
      const PATH = '/public/browser-support';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
      });

      it('同期前で active のデータが無くても、更新の履歴は返す', async () => {
        vi.mocked(findActiveDataset).mockResolvedValue(null);

        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toStrictEqual({
          dataset: null,
          features: [],
          recentChanges: [FEATURE_CHANGE],
          generatedAt: '2026-07-20T00:00:00.000Z',
        });
      });
    });

    describe('GET /public/browser-support/recent-changes', () => {
      const PATH = '/public/browser-support/recent-changes';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
      });

      it('直近30日に更新が無ければ、空の配列を返す', async () => {
        vi.mocked(findRecentFeatureChanges).mockResolvedValue([]);

        const res = await app.request(PATH);

        await expect(res.json()).resolves.toStrictEqual({ recentChanges: [] });
      });
    });

    describe('GET /public/browser-support/features/:featureId', () => {
      const PATH = '/public/browser-support/features';

      it('100字の ID は受け付けて DB を読む', async () => {
        const res = await app.request(`${PATH}/${'a'.repeat(100)}`);

        expect(res.status).toBe(404);
        expect(findActiveDataset).toHaveBeenCalledOnce();
      });
    });

    describe('GET /public/browser-support/health', () => {
      const PATH = '/public/browser-support/health';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T09:00:00.000Z'));
        stubRuns([NOOP_RUN]);
      });

      it('最後の成功から30時間に1ミリ秒足りなければ ok のまま', async () => {
        vi.setSystemTime(new Date('2026-07-20T11:59:59.999Z'));

        const res = await app.request(PATH);

        expect(res.status).toBe(200);
      });

      it('同期の履歴が無ければ、stale を 503 で返す', async () => {
        stubRuns([]);

        const res = await app.request(PATH);

        expect(res.status).toBe(503);
        await expect(res.json()).resolves.toMatchObject({
          status: 'stale',
          lastSuccessAt: null,
          lastRun: null,
        });
      });

      it('query 付きの GET は DB を読まずに 400 を返す', async () => {
        const res = await app.request(`${PATH}?v=1`);

        expect(res.status).toBe(400);
        expect(findRecentSyncRuns).not.toHaveBeenCalled();
      });
    });

    describe('GET /public/reading-list', () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findDigestsSince).mockResolvedValue([]);
      });

      const TODAY_ARTICLE = {
        ...BARE_ARTICLE,
        id: 21,
        publishedAt: '2026-07-19T15:00:00.000Z',
      };
      const YESTERDAY_ARTICLE = {
        ...BARE_ARTICLE,
        id: 20,
        publishedAt: '2026-07-19T14:59:59.000Z',
      };

      it('日本時間 9 時の同期のあとは、前日までの日を返し、当日の記事は返さない', async () => {
        vi.mocked(findRecentArticles).mockResolvedValue([
          TODAY_ARTICLE,
          YESTERDAY_ARTICLE,
          SUMMARIZED_ARTICLE,
        ]);

        const res = await app.request('/public/reading-list');

        const { days } = (await res.json()) as {
          days: Array<{ date: string }>;
        };
        expect(days.map(({ date }) => date)).toStrictEqual([
          '2026-07-19',
          '2026-07-18',
        ]);
      });

      it('日本時間 9 時の同期の前は、前日の記事も返さない', async () => {
        vi.setSystemTime(new Date('2026-07-19T23:59:59.000Z'));
        vi.mocked(findRecentArticles).mockResolvedValue([
          TODAY_ARTICLE,
          YESTERDAY_ARTICLE,
          SUMMARIZED_ARTICLE,
        ]);

        const res = await app.request('/public/reading-list');

        const { days } = (await res.json()) as {
          days: Array<{ date: string }>;
        };
        expect(days.map(({ date }) => date)).toStrictEqual(['2026-07-18']);
      });

      it('圧縮した CDN が弱い ETag にして配っても、その If-None-Match に 304 を返す', async () => {
        const etag = await readingListEtag();

        const res = await app.request('/public/reading-list', {
          headers: { 'If-None-Match': `W/${etag}` },
        });

        expect(res.status).toBe(304);
      });
    });

    describe('GET /public/reading-list/latest', () => {
      const PATH = '/public/reading-list/latest';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findLatestDigestBetween).mockResolvedValue({
          date: '2026-07-17',
          overview: 'ブラウザの説明の日。',
          picks: [{ articleId: 11, reason: '仕様が固まった。' }],
          topics: [],
        });
      });

      it('日本時間 9 時より前は、一覧と同じく前日のまとめを選ばない', async () => {
        // 日本時間では 7 月 20 日の 8 時
        vi.setSystemTime(new Date('2026-07-19T23:00:00.000Z'));

        await app.request(PATH);

        expect(findLatestDigestBetween).toHaveBeenCalledWith(
          '2026-04-21',
          '2026-07-19',
        );
      });

      it('直近90日にまとめが無ければ、記事を読まずに day を null にする', async () => {
        vi.mocked(findLatestDigestBetween).mockResolvedValue(null);

        const res = await app.request(PATH);

        await expect(res.json()).resolves.toStrictEqual({ day: null });
        expect(findRecentArticles).not.toHaveBeenCalled();
      });

      it('まとめの日の記事が残っていなければ、day を null にする', async () => {
        vi.mocked(findRecentArticles).mockResolvedValue([SUMMARIZED_ARTICLE]);

        const res = await app.request(PATH);

        await expect(res.json()).resolves.toStrictEqual({ day: null });
      });
    });

    describe('GET /public/reading-list/feed', () => {
      const PATH = '/public/reading-list/feed';

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
        vi.mocked(findDigestsSince).mockResolvedValue(DIGESTS);
      });

      it('まとめのどこにも入らなかった記事は、話題の最後に「そのほかの記事」として数える', async () => {
        vi.mocked(findRecentArticles).mockResolvedValue([
          { ...BARE_ARTICLE, id: 13, publishedAt: '2026-07-18T10:00:00.000Z' },
          SUMMARIZED_ARTICLE,
        ]);

        const res = await app.request(PATH);

        await expect(res.text()).resolves.toContain(
          '&lt;h3&gt;話題&lt;/h3&gt;&lt;ul&gt;' +
            '&lt;li&gt;CSS の解説が出た（1件）&lt;/li&gt;' +
            '&lt;li&gt;そのほかの記事（1件）&lt;/li&gt;' +
            '&lt;/ul&gt;',
        );
      });

      it('見てほしい記事も話題も無いまとめの日は、その日の記事を「この日の記事」として数える', async () => {
        vi.mocked(findDigestsSince).mockResolvedValue([
          {
            date: '2026-07-18',
            overview: 'CSS の話が中心の日。',
            picks: [],
            topics: [],
            createdAt: '2026-07-19T00:05:00.000Z',
          },
        ]);
        vi.mocked(findRecentArticles).mockResolvedValue([SUMMARIZED_ARTICLE]);

        const res = await app.request(PATH);

        await expect(res.text()).resolves.toContain(
          '&lt;h3&gt;話題&lt;/h3&gt;&lt;ul&gt;' +
            '&lt;li&gt;この日の記事（1件）&lt;/li&gt;' +
            '&lt;/ul&gt;',
        );
      });

      it('まとめがあっても、その日の記事が直近90日に無ければ配らない', async () => {
        vi.mocked(findRecentArticles).mockResolvedValue([]);

        const res = await app.request(PATH);

        expect(res.status).toBe(200);
        const xml = await res.text();
        expect(xml).toContain('<title>k8o Readings</title>');
        expect(xml).not.toContain('<item>');
      });

      it('前日のまとめが日本時間 9 時より前にできていても、9 時までは配らない', async () => {
        vi.setSystemTime(new Date('2026-07-18T23:00:00.000Z'));

        const res = await app.request(PATH);

        const xml = await res.text();
        expect(xml).not.toContain('<title>7月18日(土)のReadings</title>');
        expect(xml).toContain('<title>7月17日(金)のReadings</title>');
      });

      it.each([
        ['GET', `${PATH}?utm_source=x`],
        ['GET', `${PATH}?`],
        ['HEAD', `${PATH}?utm_source=x`],
      ])(
        'query 付きの %s %s は、DB を読まずに query の無い k8o.me のフィードの URL へ 308 で戻す',
        async (method, path) => {
          const res = await app.request(path, { method });

          expect(res.status).toBe(308);
          expect(res.headers.get('location')).toBe(
            'https://k8o.me/reading-list/feed',
          );
          expect(res.headers.get('cache-control')).toBe(DAILY_CACHE_CONTROL);
          expect(findRecentArticles).not.toHaveBeenCalled();
        },
      );
    });
  });
});
