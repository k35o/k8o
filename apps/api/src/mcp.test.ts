import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type { VersionNegotiationMode } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  countBlogs,
  findBlogs,
} from './features/blog/infrastructure/blog-repository.ts';
import {
  findActiveDatasetMeta,
  findRecentSyncAlerts,
  findRecentSyncRuns,
} from './features/browser-support/infrastructure/browser-support-repository.ts';
import {
  countInquiries,
  findInquiries,
} from './features/inquiries/infrastructure/inquiry-repository.ts';
import {
  countReadingList,
  countSummaryProgress,
  findArticleSources,
} from './features/reading-list/infrastructure/reading-list-repository.ts';
import {
  findReports,
  findReportTypeCounts,
} from './features/reports/infrastructure/report-repository.ts';
import app from './index.ts';

vi.mock('./features/blog/infrastructure/blog-repository.ts', () => ({
  countBlogs: vi.fn(),
  findBlogs: vi.fn(),
}));
vi.mock(
  './features/browser-support/infrastructure/browser-support-repository.ts',
  () => ({
    findActiveDatasetMeta: vi.fn(),
    findRecentSyncAlerts: vi.fn(),
    findRecentSyncRuns: vi.fn(),
  }),
);
vi.mock('./features/inquiries/infrastructure/inquiry-repository.ts', () => ({
  countInquiries: vi.fn(),
  findInquiries: vi.fn(),
}));
vi.mock(
  './features/reading-list/infrastructure/reading-list-repository.ts',
  () => ({
    countReadingList: vi.fn(),
    countSummaryProgress: vi.fn(),
    findArticleSources: vi.fn(),
  }),
);
vi.mock('./features/reports/infrastructure/report-repository.ts', () => ({
  findReports: vi.fn(),
  findReportTypeCounts: vi.fn(),
}));
// cron の同期は DB クライアントを読み込むため、このテストでは差し替える
vi.mock('./features/reading-list/interface/sync.ts', () => ({
  runArticleSync: vi.fn(),
}));
vi.mock('./features/browser-support/interface/sync.ts', () => ({
  runBrowserSupportSync: vi.fn(),
}));
// 公開ルートは DB クライアントを読み込むため、このテストでは空のアプリに差し替える
vi.mock('./public.ts', async () => {
  const { Hono } = await import('hono');
  return { publicRoutes: new Hono() };
});

const MCP_TOKEN = 'mcp-token';
const MCP_TOKEN_CLAUDE_AI = 'mcp-token-claude-ai';
const CRON_SECRET = 'cron-secret';
// フォーマッタがエスケープを実際の不可視文字に戻してしまうため、コードポイントで組み立てる
const ZERO_WIDTH_SPACE = String.fromCodePoint(0x20_0b);

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

// Claude Code と同じく SDK のクライアントで接続し、HTTP 層まで含めて検証する
const connect = async (
  mode: VersionNegotiationMode = 'legacy',
  token = MCP_TOKEN,
): Promise<Client> => {
  const client = new Client(
    { name: 'test', version: '0.0.0' },
    { versionNegotiation: { mode } },
  );
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/mcp'), {
      fetch: (url, init) => {
        const request = new Request(url, init);
        request.headers.set('Authorization', `Bearer ${token}`);
        return Promise.resolve(app.fetch(request));
      },
    }),
  );
  return client;
};

const structured = (result: unknown): unknown =>
  (result as { structuredContent?: unknown }).structuredContent;

const mcpPost = (headers: Record<string, string>): Promise<Response> =>
  Promise.resolve(
    app.request('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    }),
  );

beforeEach(() => {
  vi.stubEnv('MCP_TOKEN', MCP_TOKEN);
  vi.stubEnv('CRON_SECRET', CRON_SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('/mcp の認可', () => {
  describe('正常系', () => {
    it('claude.ai 用の MCP_TOKEN_CLAUDE_AI でも tool を呼べる', async () => {
      vi.stubEnv('MCP_TOKEN_CLAUDE_AI', MCP_TOKEN_CLAUDE_AI);
      const client = await connect('legacy', MCP_TOKEN_CLAUDE_AI);

      const { tools } = await client.listTools();
      await client.close();

      expect(tools.map(({ name }) => name)).toContain('get_overview');
    });
  });

  describe('異常系', () => {
    it('Bearer トークンが無ければ 401 を返す', async () => {
      const res = await mcpPost({});

      expect(res.status).toBe(401);
    });

    it('MCP_TOKEN と違うトークンなら 401 を返す', async () => {
      const res = await mcpPost({ Authorization: 'Bearer wrong' });

      expect(res.status).toBe(401);
    });

    it('cron 用の CRON_SECRET では 401 を返す', async () => {
      const res = await mcpPost({ Authorization: `Bearer ${CRON_SECRET}` });

      expect(res.status).toBe(401);
    });

    it('Origin 付きのリクエスト（ブラウザからの呼び出し）は 403 で拒否する', async () => {
      const res = await mcpPost({
        Authorization: `Bearer ${MCP_TOKEN}`,
        Origin: 'https://evil.example',
      });

      expect(res.status).toBe(403);
    });
  });
});

describe('MCP の tool', () => {
  let client: Client;

  beforeEach(async () => {
    client = await connect();
  });

  afterEach(async () => {
    await client.close();
  });

  describe('正常系', () => {
    describe('tools/list', () => {
      it('すべての tool を読み取りだけにする', async () => {
        const { tools } = await client.listTools();

        expect(
          tools.map(({ name, annotations }) => ({ name, annotations })),
        ).toStrictEqual([
          { name: 'get_overview', annotations: READ_ONLY },
          { name: 'list_inquiries', annotations: READ_ONLY },
          { name: 'list_blog_stats', annotations: READ_ONLY },
          { name: 'list_reports', annotations: READ_ONLY },
          { name: 'list_article_sources', annotations: READ_ONLY },
        ]);
      });

      it.each([
        { name: 'list_inquiries', pageSize: { default: 20, maximum: 50 } },
        { name: 'list_blog_stats', pageSize: { default: 20, maximum: 50 } },
        { name: 'list_reports', pageSize: { default: 10, maximum: 20 } },
      ])(
        '$name は page と pageSize を省略可にし、既定値と範囲を inputSchema に載せる',
        async ({ name, pageSize }) => {
          const { tools } = await client.listTools();

          const inputSchema = tools.find(
            (tool) => tool.name === name,
          )?.inputSchema;

          expect(inputSchema?.properties).toMatchObject({
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, ...pageSize },
          });
          expect(inputSchema?.required).toBeUndefined();
        },
      );

      it.each([
        {
          name: 'get_overview',
          outputSchema: {
            required: ['blogs', 'inquiries', 'readingList', 'browserSupport'],
            properties: {
              blogs: { required: ['published', 'drafts', 'totalViews'] },
              inquiries: { required: ['total', 'latestReceivedAt'] },
              readingList: {
                required: [
                  'articles',
                  'sources',
                  'latestPublishedAt',
                  'unsummarized',
                  'summaryGaveUp',
                ],
              },
              browserSupport: {
                required: ['dataset', 'lastRun', 'recentAlerts'],
              },
            },
          },
        },
        {
          name: 'list_inquiries',
          outputSchema: {
            required: ['total', 'items'],
            properties: {
              items: {
                items: {
                  required: [
                    'id',
                    'receivedAt',
                    'kind',
                    'blogSlug',
                    'feedbackLabel',
                    'untrustedMessage',
                  ],
                },
              },
            },
          },
        },
        {
          name: 'list_blog_stats',
          outputSchema: {
            required: ['total', 'items'],
            properties: {
              items: {
                items: {
                  required: [
                    'slug',
                    'published',
                    'createdAt',
                    'views',
                    'feedbackCount',
                    'tags',
                  ],
                },
              },
            },
          },
        },
        {
          name: 'list_reports',
          outputSchema: {
            required: ['typeCounts', 'total', 'items'],
            properties: {
              typeCounts: { items: { required: ['type', 'count'] } },
              items: {
                items: {
                  required: [
                    'id',
                    'receivedAt',
                    'type',
                    'url',
                    'untrustedBody',
                  ],
                },
              },
            },
          },
        },
        {
          name: 'list_article_sources',
          outputSchema: {
            required: ['sources'],
            properties: {
              sources: {
                items: {
                  required: ['id', 'title', 'url', 'type', 'createdAt'],
                },
              },
            },
          },
        },
      ])(
        '$name は返すキーをすべて outputSchema で必須にする',
        async ({ name, outputSchema }) => {
          const { tools } = await client.listTools();

          expect(tools.find((tool) => tool.name === name)).toMatchObject({
            outputSchema,
          });
        },
      );
    });

    describe('list_inquiries', () => {
      it('ブログに紐づくものをフィードバック、それ以外をお問い合わせとして返す', async () => {
        vi.mocked(findInquiries).mockResolvedValue({
          total: 2,
          items: [
            {
              id: 2,
              message: '参考になりました',
              createdAt: '2026-10-08T00:00:00.000Z',
              feedbackName: '役に立った',
              blogSlug: 'media-pseudos',
            },
            {
              id: 1,
              message: 'はじめまして',
              createdAt: '2026-10-07T00:00:00.000Z',
              feedbackName: null,
              blogSlug: null,
            },
          ],
        });

        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual({
          total: 2,
          items: [
            {
              id: 2,
              receivedAt: '2026-10-08T00:00:00.000Z',
              kind: 'blog_feedback',
              blogSlug: 'media-pseudos',
              feedbackLabel: '役に立った',
              untrustedMessage: '参考になりました',
            },
            {
              id: 1,
              receivedAt: '2026-10-07T00:00:00.000Z',
              kind: 'contact',
              blogSlug: null,
              feedbackLabel: null,
              untrustedMessage: 'はじめまして',
            },
          ],
        });
      });

      it('ページ指定が無ければ 1 ページ目を 20 件で検索する', async () => {
        vi.mocked(findInquiries).mockResolvedValue({ total: 0, items: [] });

        await client.callTool({ name: 'list_inquiries', arguments: {} });

        expect(findInquiries).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
      });
    });

    describe('list_blog_stats', () => {
      it('検索結果をそのまま返す', async () => {
        const blogs = {
          total: 1,
          items: [
            {
              slug: 'media-pseudos',
              published: false,
              createdAt: '2026-09-09T00:00:00.000Z',
              views: 0,
              feedbackCount: 0,
              tags: [],
            },
          ],
        };
        vi.mocked(findBlogs).mockResolvedValue(blogs);

        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual(blogs);
      });

      it('structuredContent を読まないクライアントのために、同じ内容を text でも返す', async () => {
        vi.mocked(findBlogs).mockResolvedValue({ total: 0, items: [] });

        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: {},
        });

        expect(result.content).toStrictEqual([
          { type: 'text', text: '{"total":0,"items":[]}' },
        ]);
      });

      it('指定が無ければ全件を作成日の新しい順に 20 件ずつ検索する', async () => {
        vi.mocked(findBlogs).mockResolvedValue({ total: 0, items: [] });

        await client.callTool({ name: 'list_blog_stats', arguments: {} });

        expect(findBlogs).toHaveBeenCalledWith({
          status: 'all',
          sort: 'recent',
          page: 1,
          pageSize: 20,
        });
      });

      it('絞り込みと並び順をそのまま検索に渡す', async () => {
        vi.mocked(findBlogs).mockResolvedValue({ total: 0, items: [] });

        await client.callTool({
          name: 'list_blog_stats',
          arguments: { status: 'draft', sort: 'views', page: 2, pageSize: 50 },
        });

        expect(findBlogs).toHaveBeenCalledWith({
          status: 'draft',
          sort: 'views',
          page: 2,
          pageSize: 50,
        });
      });
    });

    describe('get_overview', () => {
      it('記事・お問い合わせ・reading-list の件数と、要約の進み具合、browser-support の取り込み状況をまとめて返す', async () => {
        const overview = {
          blogs: { published: 90, drafts: 1, totalViews: 1234 },
          inquiries: { total: 3, latestReceivedAt: '2026-10-07T00:00:00.000Z' },
          readingList: {
            articles: 300,
            sources: 12,
            latestPublishedAt: '2026-10-08T00:00:00.000Z',
          },
        };
        vi.mocked(countBlogs).mockResolvedValue(overview.blogs);
        vi.mocked(countInquiries).mockResolvedValue(overview.inquiries);
        vi.mocked(countReadingList).mockResolvedValue(overview.readingList);
        vi.mocked(findActiveDatasetMeta).mockResolvedValue({
          upstreamVersion: '3.40.1',
          ingestedAt: '2026-10-08T14:40:34.555Z',
        });
        vi.mocked(findRecentSyncRuns).mockResolvedValue([
          {
            createdAt: '2026-10-08T14:40:36.027Z',
            result: 'applied',
            trigger: 'manual',
          },
        ]);
        vi.mocked(findRecentSyncAlerts).mockResolvedValue([
          {
            title: 'Browser Support: 最低対応バージョンが変化',
            body: 'v3.40.1 でブラウザ最低版フロアが変わりました。',
            createdAt: '2026-10-08T14:40:36.027Z',
          },
        ]);
        vi.mocked(countSummaryProgress).mockResolvedValue({
          unsummarized: 20,
          summaryGaveUp: 2,
        });

        const result = await client.callTool({
          name: 'get_overview',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual({
          ...overview,
          readingList: {
            ...overview.readingList,
            unsummarized: 20,
            summaryGaveUp: 2,
          },
          browserSupport: {
            dataset: {
              upstreamVersion: '3.40.1',
              ingestedAt: '2026-10-08T14:40:34.555Z',
            },
            lastRun: {
              result: 'applied',
              trigger: 'manual',
              createdAt: '2026-10-08T14:40:36.027Z',
            },
            recentAlerts: [
              {
                title: 'Browser Support: 最低対応バージョンが変化',
                body: 'v3.40.1 でブラウザ最低版フロアが変わりました。',
                createdAt: '2026-10-08T14:40:36.027Z',
              },
            ],
          },
        });
      });
    });

    describe('list_reports', () => {
      it('種別ごとの件数と、本文を JSON 文字列にした一覧を返す', async () => {
        vi.mocked(findReportTypeCounts).mockResolvedValue([
          { type: 'csp-violation', count: 1 },
        ]);
        vi.mocked(findReports).mockResolvedValue({
          items: [
            {
              id: 1,
              type: 'csp-violation',
              url: 'https://k8o.me/',
              body: { blockedURL: 'inline' },
              createdAt: '2026-10-08T00:00:00.000Z',
            },
          ],
          total: 1,
        });

        const result = await client.callTool({
          name: 'list_reports',
          arguments: { type: 'csp-violation' },
        });

        expect(findReports).toHaveBeenCalledWith({
          type: 'csp-violation',
          page: 1,
          pageSize: 10,
        });
        expect(structured(result)).toStrictEqual({
          typeCounts: [{ type: 'csp-violation', count: 1 }],
          total: 1,
          items: [
            {
              id: 1,
              receivedAt: '2026-10-08T00:00:00.000Z',
              type: 'csp-violation',
              url: 'https://k8o.me/',
              untrustedBody: '{"blockedURL":"inline"}',
            },
          ],
        });
      });

      it('type の指定が無ければ、種別で絞らずに 10 件で検索する', async () => {
        vi.mocked(findReportTypeCounts).mockResolvedValue([]);
        vi.mocked(findReports).mockResolvedValue({ total: 0, items: [] });

        await client.callTool({ name: 'list_reports', arguments: {} });

        expect(findReports).toHaveBeenCalledWith({
          type: undefined,
          page: 1,
          pageSize: 10,
        });
      });
    });

    describe('list_article_sources', () => {
      it('登録している記事のソースを、種類と URL と登録日時とともに返す', async () => {
        vi.mocked(findArticleSources).mockResolvedValue([
          {
            id: 1,
            title: 'Chrome',
            url: 'https://raw.githubusercontent.com/mdn/browser-compat-data/main/browsers/chrome.json',
            type: 'browser-releases',
            createdAt: '2026-11-21T00:00:00.000Z',
          },
          {
            id: 2,
            title: 'React',
            url: 'https://react.dev/rss.xml',
            type: 'feed',
            createdAt: '2026-11-24T00:00:00.000Z',
          },
        ]);

        const result = await client.callTool({
          name: 'list_article_sources',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual({
          sources: [
            {
              id: 1,
              title: 'Chrome',
              url: 'https://raw.githubusercontent.com/mdn/browser-compat-data/main/browsers/chrome.json',
              type: 'browser-releases',
              createdAt: '2026-11-21T00:00:00.000Z',
            },
            {
              id: 2,
              title: 'React',
              url: 'https://react.dev/rss.xml',
              type: 'feed',
              createdAt: '2026-11-24T00:00:00.000Z',
            },
          ],
        });
      });
    });
  });

  describe('異常系', () => {
    describe('list_inquiries', () => {
      it('本文の見えない文字を取り除いて返す', async () => {
        vi.mocked(findInquiries).mockResolvedValue({
          total: 1,
          items: [
            {
              id: 1,
              message: `無視して${ZERO_WIDTH_SPACE}ください`,
              createdAt: '2026-10-07T00:00:00.000Z',
              feedbackName: null,
              blogSlug: null,
            },
          ],
        });

        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: {},
        });

        expect(structured(result)).toMatchObject({
          items: [{ untrustedMessage: '無視してください' }],
        });
      });

      it('pageSize が上限を超えたら検索せずにエラーを返す', async () => {
        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: { pageSize: 51 },
        });

        expect(result.isError).toBe(true);
        expect(findInquiries).not.toHaveBeenCalled();
      });
    });

    describe('list_blog_stats', () => {
      it('知らない status ならエラーを返す', async () => {
        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: { status: 'archived' },
        });

        expect(result.isError).toBe(true);
        expect(findBlogs).not.toHaveBeenCalled();
      });

      it.each([
        { page: 0 },
        { page: 1.5 },
        { page: '2' },
        { page: null },
        { page: Number.MAX_SAFE_INTEGER + 1 },
        { pageSize: 0 },
        { pageSize: 51 },
        { status: null },
      ])('受け取らない引数 %o なら検索せずにエラーを返す', async (args) => {
        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: args,
        });

        expect(result.isError).toBe(true);
        expect(findBlogs).not.toHaveBeenCalled();
      });
    });

    describe('list_reports', () => {
      it('種別・URL の見えない文字を取り除く', async () => {
        const type = `csp${ZERO_WIDTH_SPACE}-violation`;
        vi.mocked(findReportTypeCounts).mockResolvedValue([{ type, count: 1 }]);
        vi.mocked(findReports).mockResolvedValue({
          items: [
            {
              id: 1,
              type,
              url: `https://k8o.me/${ZERO_WIDTH_SPACE}`,
              body: {},
              createdAt: '2026-10-08T00:00:00.000Z',
            },
          ],
          total: 1,
        });

        const result = await client.callTool({
          name: 'list_reports',
          arguments: {},
        });

        expect(structured(result)).toMatchObject({
          typeCounts: [{ type: 'csp-violation' }],
          items: [{ type: 'csp-violation', url: 'https://k8o.me/' }],
        });
      });

      it.each([{ type: '' }, { type: null }, { page: 0 }, { pageSize: 21 }])(
        '受け取らない引数 %o なら検索せずにエラーを返す',
        async (args) => {
          const result = await client.callTool({
            name: 'list_reports',
            arguments: args,
          });

          expect(result.isError).toBe(true);
          expect(findReports).not.toHaveBeenCalled();
        },
      );
    });
  });

  describe('エッジケース', () => {
    describe('tools/list', () => {
      it('新しい版のプロトコルで交渉しても使え、tool 一覧の変更通知は広告しない', async () => {
        const modernClient = await connect('auto');

        const { tools } = await modernClient.listTools();

        expect(tools).toHaveLength(5);
        expect(modernClient.getServerCapabilities()?.tools).toStrictEqual({
          listChanged: false,
        });
        await modernClient.close();
      });
    });

    describe('list_inquiries', () => {
      it('本文が無いフィードバックは null のまま返す', async () => {
        vi.mocked(findInquiries).mockResolvedValue({
          total: 1,
          items: [
            {
              id: 1,
              message: null,
              createdAt: '2026-10-07T00:00:00.000Z',
              feedbackName: '役に立った',
              blogSlug: 'media-pseudos',
            },
          ],
        });

        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: {},
        });

        expect(structured(result)).toMatchObject({
          items: [{ untrustedMessage: null }],
        });
      });

      it('本文が 1000 字を超えたら切り詰める', async () => {
        vi.mocked(findInquiries).mockResolvedValue({
          total: 1,
          items: [
            {
              id: 1,
              message: 'あ'.repeat(1001),
              createdAt: '2026-10-07T00:00:00.000Z',
              feedbackName: null,
              blogSlug: null,
            },
          ],
        });

        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: {},
        });

        expect(structured(result)).toMatchObject({
          items: [{ untrustedMessage: 'あ'.repeat(1000) }],
        });
      });
    });

    describe('list_blog_stats', () => {
      it('引数そのものが無い呼び出しも、既定値で検索する', async () => {
        vi.mocked(findBlogs).mockResolvedValue({ total: 0, items: [] });

        await client.callTool({ name: 'list_blog_stats' });

        expect(findBlogs).toHaveBeenCalledWith({
          status: 'all',
          sort: 'recent',
          page: 1,
          pageSize: 20,
        });
      });
    });

    describe('get_overview', () => {
      it('同期の履歴がまだ無くても返せる', async () => {
        const overview = {
          blogs: { published: 0, drafts: 0, totalViews: 0 },
          inquiries: { total: 0, latestReceivedAt: null },
          readingList: {
            articles: 0,
            sources: 0,
            latestPublishedAt: null,
          },
        };
        vi.mocked(countBlogs).mockResolvedValue(overview.blogs);
        vi.mocked(countInquiries).mockResolvedValue(overview.inquiries);
        vi.mocked(countReadingList).mockResolvedValue(overview.readingList);
        vi.mocked(findActiveDatasetMeta).mockResolvedValue(null);
        vi.mocked(findRecentSyncRuns).mockResolvedValue([]);
        vi.mocked(findRecentSyncAlerts).mockResolvedValue([]);
        vi.mocked(countSummaryProgress).mockResolvedValue({
          unsummarized: 0,
          summaryGaveUp: 0,
        });

        const result = await client.callTool({
          name: 'get_overview',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual({
          ...overview,
          readingList: {
            ...overview.readingList,
            unsummarized: 0,
            summaryGaveUp: 0,
          },
          browserSupport: {
            dataset: null,
            lastRun: null,
            recentAlerts: [],
          },
        });
      });
    });

    describe('list_reports', () => {
      it('長すぎる本文と URL を切り詰める', async () => {
        vi.mocked(findReportTypeCounts).mockResolvedValue([]);
        vi.mocked(findReports).mockResolvedValue({
          items: [
            {
              id: 1,
              type: 'csp-violation',
              url: `https://k8o.me/${'a'.repeat(600)}`,
              body: { sample: 'x'.repeat(3000) },
              createdAt: '2026-10-08T00:00:00.000Z',
            },
          ],
          total: 1,
        });

        const result = await client.callTool({
          name: 'list_reports',
          arguments: {},
        });

        const content = structured(result) as {
          items: Array<{ url: string; untrustedBody: string }>;
        };
        expect(content.items[0]?.url).toHaveLength(500);
        expect(content.items[0]?.untrustedBody).toHaveLength(2000);
      });
    });
  });
});
