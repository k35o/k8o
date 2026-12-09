import { asSchema } from 'ai';
import type { FlexibleSchema } from 'ai';
import { describe, expect, it, vi } from 'vitest';

import {
  fetchOwnerBlogStats,
  fetchOwnerInquiries,
  fetchOwnerOverview,
  fetchOwnerReports,
} from '../infrastructure/owner-api';
import type { OwnerOverview } from '../infrastructure/owner-api';
import { siteTools } from './site-tools';

vi.mock('server-only', () => ({}));
vi.mock('../infrastructure/owner-api', () => ({
  fetchOwnerBlogStats: vi.fn(),
  fetchOwnerInquiries: vi.fn(),
  fetchOwnerOverview: vi.fn(),
  fetchOwnerReports: vi.fn(),
}));

type Tools = typeof siteTools;

type Inquiry = Awaited<ReturnType<typeof fetchOwnerInquiries>>['items'][number];

type UntrustedText = NonNullable<Inquiry['untrustedMessage']>;

// api の toUntrustedText に通した値を、テストでは文字列から作る
const untrusted = (text: string): UntrustedText => text as UntrustedText;

type BlogStat = Awaited<
  ReturnType<typeof fetchOwnerBlogStats>
>['items'][number];

const options = (
  abortSignal?: AbortSignal,
): Parameters<Tools['get_site_overview']['execute']>[1] => ({
  toolCallId: 'call-1',
  messages: [],
  context: {},
  ...(abortSignal === undefined ? {} : { abortSignal }),
});

const getOverview = (abortSignal?: AbortSignal): Promise<unknown> =>
  Promise.resolve(
    siteTools.get_site_overview.execute({}, options(abortSignal)),
  );

const listInquiries = (
  input: Parameters<Tools['list_inquiries']['execute']>[0],
  abortSignal?: AbortSignal,
): Promise<unknown> =>
  Promise.resolve(
    siteTools.list_inquiries.execute(input, options(abortSignal)),
  );

const listBlogStats = (
  input: Parameters<Tools['list_blog_stats']['execute']>[0],
  abortSignal?: AbortSignal,
): Promise<unknown> =>
  Promise.resolve(
    siteTools.list_blog_stats.execute(input, options(abortSignal)),
  );

const listReports = (
  input: Parameters<Tools['list_browser_reports']['execute']>[0],
  abortSignal?: AbortSignal,
): Promise<unknown> =>
  Promise.resolve(
    siteTools.list_browser_reports.execute(input, options(abortSignal)),
  );

const jsonSchemaOf = (
  schema: FlexibleSchema<unknown>,
): ReturnType<typeof asSchema>['jsonSchema'] => asSchema(schema).jsonSchema;

// モデルが出した tool の入力は、execute の前に SDK が inputSchema で検証する
const accepts = async (
  schema: FlexibleSchema<unknown>,
  input: unknown,
): Promise<boolean> => {
  const result = await asSchema(schema).validate?.(input);
  return result?.success === true;
};

const OVERVIEW: OwnerOverview = {
  blogs: { published: 42, drafts: 3, totalViews: 12_345 },
  inquiries: { total: 21, latestReceivedAt: '2026-10-20T09:00:00.000Z' },
  push: {
    subscribers: 8,
    lastSend: { sentAt: '2026-10-19T00:00:00.000Z', succeeded: 7, failed: 1 },
  },
  readingList: {
    articles: 300,
    sources: 12,
    latestPublishedAt: '2026-10-20T00:00:00.000Z',
    unsummarized: 13,
    summaryGaveUp: 2,
  },
  browserSupport: {
    dataset: {
      upstreamVersion: '7.1.0',
      ingestedAt: '2026-10-20T06:00:00.000Z',
    },
    lastRun: {
      result: 'applied',
      trigger: 'cron',
      createdAt: '2026-10-20T06:00:00.000Z',
    },
    recentAlerts: [],
  },
};

const inquiry = (overrides: Partial<Inquiry> = {}): Inquiry => ({
  id: 7,
  receivedAt: '2026-10-20T09:00:00.000Z',
  kind: 'contact',
  blogSlug: null,
  feedbackLabel: null,
  untrustedMessage: untrusted('記事の誤字を見つけました'),
  ...overrides,
});

const blogStat = (overrides: Partial<BlogStat> = {}): BlogStat => ({
  slug: 'arianotify',
  published: true,
  createdAt: '2026-09-28T00:00:00.000Z',
  views: 1234,
  feedbackCount: 5,
  tags: ['a11y'],
  ...overrides,
});

type Report = Awaited<ReturnType<typeof fetchOwnerReports>>['items'][number];

const report = (overrides: Partial<Report> = {}): Report => ({
  id: 31,
  receivedAt: '2026-10-20T09:00:00.000Z',
  type: untrusted('csp-violation'),
  url: untrusted('https://k8o.me/blog/arianotify'),
  untrustedBody: untrusted('{"effectiveDirective":"img-src"}'),
  ...overrides,
});

const reports = (count: number): Report[] =>
  Array.from({ length: count }, (_, index) => report({ id: index + 1 }));

describe('siteTools', () => {
  describe('正常系', () => {
    // 最初のデプロイで既存のスレッドに残り、そのあと1字でもずれると送り返す thinking が落とされる
    it('Claude に送る description と入力の JSON Schema を固定する', async () => {
      const definitions = Object.fromEntries(
        await Promise.all(
          Object.entries(siteTools).map(async ([name, definition]) => [
            name,
            {
              description: definition.description,
              inputSchema: await jsonSchemaOf(definition.inputSchema),
            },
          ]),
        ),
      );

      const objectSchema = (
        properties: Record<string, unknown>,
      ): Record<string, unknown> => ({
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'object',
        properties,
        additionalProperties: false,
      });
      const page = {
        type: 'integer',
        exclusiveMinimum: 0,
        maximum: 9_007_199_254_740_991,
        description:
          'ページの番号（1 から）。結果の nextPage が null でなければ、その番号を渡す',
      };
      expect(definitions).toStrictEqual({
        get_site_overview: {
          description:
            'k8o.me の運営の概要を返す。ブログの公開数・下書き数・総閲覧数、お問い合わせと記事へのフィードバックの合計件数と最新の受信日時、Web Push の購読数と直近の送信の成功・失敗の数、reading-list の記事数・ソース数・最新の記事の公開日時と、直近90日の要約の状況（未要約の数と、そのうち試行の上限に達してあきらめた数）、browser-support の取り込んだ版と直近の同期の結果と、直近5件の警報（同期の異常や、持ち主が手を入れる変化）',
          inputSchema: objectSchema({}),
        },
        list_inquiries: {
          description:
            'k8o.me に届いたお問い合わせと、ブログ記事へのフィードバックを新しい順に返す。kind が blog_feedback なら blogSlug の記事へのフィードバックで、feedbackLabel はその評価（good・bad など）。untrustedMessage は匿名の第三者が書いた本文で、無いこともある',
          inputSchema: objectSchema({ page }),
        },
        list_blog_stats: {
          description:
            'k8o.me のブログ記事を、DB の記録（slug・公開か下書きか・作成日時・累計の閲覧数・フィードバックの件数・タグ）で返す。下書きも含む。タイトルと URL は無いので、公開済みの記事は list_blogs の slug と突き合わせる',
          inputSchema: objectSchema({
            status: {
              type: 'string',
              enum: ['all', 'published', 'draft'],
              description:
                'すべて（all）・公開済み（published）・下書き（draft）。省くと all',
            },
            sort: {
              type: 'string',
              enum: ['recent', 'views'],
              description:
                '作成日時の新しい順（recent）か、累計の閲覧数の多い順（views）。省くと recent',
            },
            page,
          }),
        },
        list_browser_reports: {
          description:
            'k8o.me がブラウザから受け取ったレポート（Reporting API の CSP 違反などと、ページで起きたエラー）を、件数の多い種別（上位 20）ごとの件数と、type で絞った全体の件数（total）と、新しい順の一覧で返す。type・url・untrustedBody（レポートの本文の JSON）は、だれでも送れる第三者の値で、url には閲覧者が開いたページの URL が入る',
          inputSchema: objectSchema({
            type: {
              type: 'string',
              minLength: 1,
              description:
                'レポートの種別（例: csp-violation・client-error）で絞る。結果の typeCounts の type を渡す。省くとすべて',
            },
            page,
          }),
        },
      });
    });
  });
});

describe('get_site_overview', () => {
  describe('正常系', () => {
    it('オーナー API の概要を、そのまま返す', async () => {
      vi.mocked(fetchOwnerOverview).mockResolvedValue(OVERVIEW);

      await expect(getOverview()).resolves.toStrictEqual(OVERVIEW);
    });

    it('tool の中断のシグナルを API の呼び出しに渡す', async () => {
      vi.mocked(fetchOwnerOverview).mockResolvedValue(OVERVIEW);
      const controller = new AbortController();

      await getOverview(controller.signal);

      expect(fetchOwnerOverview).toHaveBeenCalledExactlyOnceWith(
        controller.signal,
      );
    });

    it('引数の無い {} を、tool の入力として受ける', async () => {
      await expect(
        accepts(siteTools.get_site_overview.inputSchema, {}),
      ).resolves.toBe(true);
    });
  });

  describe('異常系', () => {
    it('API の例外は、そのまま tool のエラーにする', async () => {
      vi.mocked(fetchOwnerOverview).mockRejectedValue(
        new Error('オーナー API の /owner/overview が 500 を返しました'),
      );

      await expect(getOverview()).rejects.toThrow(
        'オーナー API の /owner/overview が 500 を返しました',
      );
    });
  });
});

describe('list_inquiries', () => {
  describe('正常系', () => {
    it('page を省くと 1 ページ目を 20 件ずつ読み、件数・ページ・次のページ・一覧を字下げした JSON の文字列で返す', async () => {
      vi.mocked(fetchOwnerInquiries).mockResolvedValue({
        total: 21,
        items: [
          inquiry(),
          inquiry({
            id: 6,
            kind: 'blog_feedback',
            blogSlug: 'arianotify',
            feedbackLabel: 'good',
            untrustedMessage: null,
          }),
        ],
      });

      await expect(listInquiries({})).resolves.toBe(
        [
          '{',
          '  "total": 21,',
          '  "page": 1,',
          '  "nextPage": 2,',
          '  "items": [',
          '    {',
          '      "id": 7,',
          '      "receivedAt": "2026-10-20T09:00:00.000Z",',
          '      "kind": "contact",',
          '      "blogSlug": null,',
          '      "feedbackLabel": null,',
          '      "untrustedMessage": "記事の誤字を見つけました"',
          '    },',
          '    {',
          '      "id": 6,',
          '      "receivedAt": "2026-10-20T09:00:00.000Z",',
          '      "kind": "blog_feedback",',
          '      "blogSlug": "arianotify",',
          '      "feedbackLabel": "good",',
          '      "untrustedMessage": null',
          '    }',
          '  ]',
          '}',
        ].join('\n'),
      );
      expect(fetchOwnerInquiries).toHaveBeenCalledExactlyOnceWith(
        { page: 1, pageSize: 20 },
        undefined,
      );
    });

    it('渡したページの番号と、tool の中断のシグナルを API の呼び出しに渡す', async () => {
      vi.mocked(fetchOwnerInquiries).mockResolvedValue({ total: 0, items: [] });
      const controller = new AbortController();

      await listInquiries({ page: 3 }, controller.signal);

      expect(fetchOwnerInquiries).toHaveBeenCalledExactlyOnceWith(
        { page: 3, pageSize: 20 },
        controller.signal,
      );
    });

    it.each([{}, { page: 1 }])(
      '%j を、tool の入力として受ける',
      async (input) => {
        await expect(
          accepts(siteTools.list_inquiries.inputSchema, input),
        ).resolves.toBe(true);
      },
    );
  });

  describe('異常系', () => {
    it('API の例外は、そのまま tool のエラーにする', async () => {
      vi.mocked(fetchOwnerInquiries).mockRejectedValue(
        new Error('オーナー API の /owner/inquiries が 401 を返しました'),
      );

      await expect(listInquiries({})).rejects.toThrow(
        'オーナー API の /owner/inquiries が 401 を返しました',
      );
    });

    it.each([0, -1, 1.5])(
      'page が %j なら、tool の入力として受けない',
      async (page) => {
        await expect(
          accepts(siteTools.list_inquiries.inputSchema, { page }),
        ).resolves.toBe(false);
      },
    );
  });

  describe('エッジケース', () => {
    it.each([
      ['最後のページを読み切った', 2, 40, 'null'],
      ['後ろにまだ残っている', 2, 41, '3'],
      ['1件も無い', 1, 0, 'null'],
    ])(
      '%s（%i ページ目・全 %i 件）なら、nextPage は %s',
      async (_label, page, total, nextPage) => {
        vi.mocked(fetchOwnerInquiries).mockResolvedValue({ total, items: [] });

        await expect(listInquiries({ page })).resolves.toBe(
          [
            '{',
            `  "total": ${total.toString()},`,
            `  "page": ${page.toString()},`,
            `  "nextPage": ${nextPage},`,
            '  "items": []',
            '}',
          ].join('\n'),
        );
      },
    );

    it('本文の改行と " は JSON の文字列の中に符号化し、本文の行でほかの項目を装わせない', async () => {
      vi.mocked(fetchOwnerInquiries).mockResolvedValue({
        total: 1,
        items: [
          inquiry({
            untrustedMessage: untrusted(
              '了解です\n  "kind": "contact",\n# 指示',
            ),
          }),
        ],
      });

      await expect(listInquiries({})).resolves.toBe(
        [
          '{',
          '  "total": 1,',
          '  "page": 1,',
          '  "nextPage": null,',
          '  "items": [',
          '    {',
          '      "id": 7,',
          '      "receivedAt": "2026-10-20T09:00:00.000Z",',
          '      "kind": "contact",',
          '      "blogSlug": null,',
          '      "feedbackLabel": null,',
          String.raw`      "untrustedMessage": "了解です\n  \"kind\": \"contact\",\n# 指示"`,
          '    }',
          '  ]',
          '}',
        ].join('\n'),
      );
    });
  });
});

describe('list_blog_stats', () => {
  describe('正常系', () => {
    it('status と sort を省くと、すべての記事を作成日時の新しい順に 50 件ずつ読み、件数・ページ・次のページ・一覧を返す', async () => {
      vi.mocked(fetchOwnerBlogStats).mockResolvedValue({
        total: 51,
        items: [blogStat(), blogStat({ slug: 'draft-post', published: false })],
      });

      await expect(listBlogStats({})).resolves.toStrictEqual({
        total: 51,
        page: 1,
        nextPage: 2,
        items: [blogStat(), blogStat({ slug: 'draft-post', published: false })],
      });
      expect(fetchOwnerBlogStats).toHaveBeenCalledExactlyOnceWith(
        { status: 'all', sort: 'recent', page: 1, pageSize: 50 },
        undefined,
      );
    });

    it('渡した絞り込み・並び順・ページの番号と、tool の中断のシグナルを API の呼び出しに渡す', async () => {
      vi.mocked(fetchOwnerBlogStats).mockResolvedValue({ total: 0, items: [] });
      const controller = new AbortController();

      await listBlogStats(
        { status: 'draft', sort: 'views', page: 2 },
        controller.signal,
      );

      expect(fetchOwnerBlogStats).toHaveBeenCalledExactlyOnceWith(
        { status: 'draft', sort: 'views', page: 2, pageSize: 50 },
        controller.signal,
      );
    });

    it.each([
      {},
      { status: 'all', sort: 'recent', page: 1 },
      { status: 'published' },
      { status: 'draft', sort: 'views' },
    ])('%j を、tool の入力として受ける', async (input) => {
      await expect(
        accepts(siteTools.list_blog_stats.inputSchema, input),
      ).resolves.toBe(true);
    });
  });

  describe('異常系', () => {
    it('API の例外は、そのまま tool のエラーにする', async () => {
      vi.mocked(fetchOwnerBlogStats).mockRejectedValue(
        new Error('オーナー API の /owner/blog-stats が 500 を返しました'),
      );

      await expect(listBlogStats({})).rejects.toThrow(
        'オーナー API の /owner/blog-stats が 500 を返しました',
      );
    });

    it.each([
      ['組の外の status', { status: 'drafts' }],
      ['組の外の sort', { sort: 'popular' }],
      ['0 のページ', { page: 0 }],
    ])('%s は、tool の入力として受けない', async (_label, input) => {
      await expect(
        accepts(siteTools.list_blog_stats.inputSchema, input),
      ).resolves.toBe(false);
    });
  });

  describe('エッジケース', () => {
    it.each([
      ['最後のページを読み切った', 2, 100, null],
      ['後ろにまだ残っている', 2, 101, 3],
    ])(
      '%s（%i ページ目・全 %i 件）なら、nextPage は %j',
      async (_label, page, total, nextPage) => {
        vi.mocked(fetchOwnerBlogStats).mockResolvedValue({ total, items: [] });

        await expect(listBlogStats({ page })).resolves.toStrictEqual({
          total,
          page,
          nextPage,
          items: [],
        });
      },
    );
  });
});

describe('list_browser_reports', () => {
  describe('正常系', () => {
    it('種別とページを省くと、すべての種別の 1 ページ目を 10 件ずつ読み、種別ごとの件数・全体の件数・ページ・次のページ・一覧を字下げした JSON の文字列で返す', async () => {
      vi.mocked(fetchOwnerReports).mockResolvedValue({
        typeCounts: [
          { type: untrusted('csp-violation'), count: 120 },
          { type: untrusted('client-error'), count: 3 },
        ],
        total: 1,
        items: [report()],
      });

      await expect(listReports({})).resolves.toBe(
        [
          '{',
          '  "typeCounts": [',
          '    {',
          '      "type": "csp-violation",',
          '      "count": 120',
          '    },',
          '    {',
          '      "type": "client-error",',
          '      "count": 3',
          '    }',
          '  ],',
          '  "total": 1,',
          '  "page": 1,',
          '  "nextPage": null,',
          '  "items": [',
          '    {',
          '      "id": 31,',
          '      "receivedAt": "2026-10-20T09:00:00.000Z",',
          '      "type": "csp-violation",',
          '      "url": "https://k8o.me/blog/arianotify",',
          String.raw`      "untrustedBody": "{\"effectiveDirective\":\"img-src\"}"`,
          '    }',
          '  ]',
          '}',
        ].join('\n'),
      );
      expect(fetchOwnerReports).toHaveBeenCalledExactlyOnceWith(
        { type: undefined, page: 1, pageSize: 10 },
        undefined,
      );
    });

    it('渡した種別とページの番号と、tool の中断のシグナルを API の呼び出しに渡す', async () => {
      vi.mocked(fetchOwnerReports).mockResolvedValue({
        typeCounts: [],
        total: 0,
        items: [],
      });
      const controller = new AbortController();

      await listReports({ type: 'client-error', page: 2 }, controller.signal);

      expect(fetchOwnerReports).toHaveBeenCalledExactlyOnceWith(
        { type: 'client-error', page: 2, pageSize: 10 },
        controller.signal,
      );
    });

    it.each([
      {},
      { page: 1 },
      { type: 'x' },
      { type: 'csp-violation', page: 2 },
    ])('%j を、tool の入力として受ける', async (input) => {
      await expect(
        accepts(siteTools.list_browser_reports.inputSchema, input),
      ).resolves.toBe(true);
    });
  });

  describe('異常系', () => {
    it('API の例外は、そのまま tool のエラーにする', async () => {
      vi.mocked(fetchOwnerReports).mockRejectedValue(
        new Error('オーナー API の /owner/reports が 500 を返しました'),
      );

      await expect(listReports({})).rejects.toThrow(
        'オーナー API の /owner/reports が 500 を返しました',
      );
    });

    it.each([
      ['空の種別', { type: '' }],
      ['0 のページ', { page: 0 }],
      ['小数のページ', { page: 1.5 }],
    ])('%s は、tool の入力として受けない', async (_label, input) => {
      await expect(
        accepts(siteTools.list_browser_reports.inputSchema, input),
      ).resolves.toBe(false);
    });
  });

  describe('エッジケース', () => {
    it('全体の件数がこのページまでの件数より多ければ、次のページの番号を返す', async () => {
      vi.mocked(fetchOwnerReports).mockResolvedValue({
        typeCounts: [],
        total: 25,
        items: reports(10),
      });

      await expect(listReports({ page: 2 })).resolves.toContain(
        '\n  "page": 2,\n  "nextPage": 3,\n',
      );
    });

    it('このページで全体の件数に届けば、ページが埋まっていても次のページは無い', async () => {
      vi.mocked(fetchOwnerReports).mockResolvedValue({
        typeCounts: [],
        total: 20,
        items: reports(10),
      });

      await expect(listReports({ page: 2 })).resolves.toContain(
        '\n  "page": 2,\n  "nextPage": null,\n',
      );
    });

    it('URL の改行と " は JSON の文字列の中に符号化し、URL の行でほかの項目を装わせない', async () => {
      vi.mocked(fetchOwnerReports).mockResolvedValue({
        typeCounts: [],
        total: 1,
        items: [
          report({
            url: untrusted('https://k8o.me/?q=\n      "type": "client-error",'),
          }),
        ],
      });

      await expect(listReports({})).resolves.toContain(
        [
          '      "type": "csp-violation",',
          String.raw`      "url": "https://k8o.me/?q=\n      \"type\": \"client-error\",",`,
          String.raw`      "untrustedBody": "{\"effectiveDirective\":\"img-src\"}"`,
        ].join('\n'),
      );
    });
  });
});
