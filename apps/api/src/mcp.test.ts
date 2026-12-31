import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type { VersionNegotiationMode } from '@modelcontextprotocol/client';
import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from './index.ts';
import {
  insertArticles,
  insertArticleSource,
} from './testing/insert-articles.ts';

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

// 1 が新しい
const insertBlogs = async (): Promise<void> => {
  await db.insert(db._schema.blogs).values([
    {
      id: 1,
      slug: 'draft-few-views',
      published: false,
      createdAt: '2026-09-03T00:00:00.000Z',
    },
    {
      id: 2,
      slug: 'draft-many-views',
      published: false,
      createdAt: '2026-09-02T00:00:00.000Z',
    },
    {
      id: 3,
      slug: 'media-pseudos',
      published: true,
      createdAt: '2026-09-01T00:00:00.000Z',
    },
  ]);
  await db.insert(db._schema.blogViews).values([
    { blogId: 1, views: 1 },
    { blogId: 2, views: 20 },
    { blogId: 3, views: 300 },
  ]);
};

const insertContact = async (message: string): Promise<void> => {
  await db
    .insert(db._schema.comments)
    .values({ id: 1, message, createdAt: '2026-10-07T00:00:00.000Z' });
};

const insertFeedback = async (message: string | null): Promise<void> => {
  await db.insert(db._schema.comments).values({
    id: 2,
    message,
    feedbackId: 1,
    createdAt: '2026-10-08T00:00:00.000Z',
  });
  await db.insert(db._schema.blogComment).values({ blogId: 3, commentId: 2 });
};

const insertReport = async (
  report: Partial<typeof db._schema.reportingReports.$inferInsert> = {},
): Promise<void> => {
  await db.insert(db._schema.reportingReports).values({
    type: 'csp-violation',
    url: 'https://k8o.me/',
    body: { blockedURL: 'inline' },
    createdAt: '2026-10-08T00:00:00.000Z',
    ...report,
  });
};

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
    vi.useRealTimers();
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
        await insertBlogs();
        await insertContact('はじめまして');
        await insertFeedback('参考になりました');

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
              feedbackLabel: 'good',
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

      it('ページ指定が無ければ、新しい 20 件を返す', async () => {
        await db.insert(db._schema.comments).values(
          Array.from({ length: 21 }, (_, i) => ({
            id: i + 1,
            message: 'はじめまして',
            createdAt: new Date(Date.UTC(2026, 9, i + 1)).toISOString(),
          })),
        );

        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: {},
        });

        const { total, items } = structured(result) as {
          total: number;
          items: Array<{ id: number }>;
        };
        expect(total).toBe(21);
        expect(items).toHaveLength(20);
        expect(items[0]?.id).toBe(21);
      });
    });

    describe('list_blog_stats', () => {
      it('指定が無ければ、下書きも含めて作成日の新しい順に返す', async () => {
        await insertBlogs();

        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual({
          total: 3,
          items: [
            {
              slug: 'draft-few-views',
              published: false,
              createdAt: '2026-09-03T00:00:00.000Z',
              views: 1,
              feedbackCount: 0,
              tags: [],
            },
            {
              slug: 'draft-many-views',
              published: false,
              createdAt: '2026-09-02T00:00:00.000Z',
              views: 20,
              feedbackCount: 0,
              tags: [],
            },
            {
              slug: 'media-pseudos',
              published: true,
              createdAt: '2026-09-01T00:00:00.000Z',
              views: 300,
              feedbackCount: 0,
              tags: [],
            },
          ],
        });
      });

      it('structuredContent を読まないクライアントのために、同じ内容を text でも返す', async () => {
        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: {},
        });

        expect(result.content).toStrictEqual([
          { type: 'text', text: '{"items":[],"total":0}' },
        ]);
      });

      it('ページ指定が無ければ 20 件を返す', async () => {
        await db.insert(db._schema.blogs).values(
          Array.from({ length: 21 }, (_, i) => ({
            slug: `blog-${i}`,
            published: true,
          })),
        );

        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: {},
        });

        const { total, items } = structured(result) as {
          total: number;
          items: unknown[];
        };
        expect(total).toBe(21);
        expect(items).toHaveLength(20);
      });

      it('絞り込み・並び順・ページの指定に従って返す', async () => {
        await insertBlogs();

        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: { status: 'draft', sort: 'views', page: 2, pageSize: 1 },
        });

        expect(structured(result)).toMatchObject({
          total: 2,
          items: [{ slug: 'draft-few-views' }],
        });
      });
    });

    describe('get_overview', () => {
      it('記事・お問い合わせ・reading-list の件数と、要約の進み具合、browser-support の取り込み状況をまとめて返す', async () => {
        vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
        vi.setSystemTime(new Date('2026-10-09T00:00:00.000Z'));
        await insertBlogs();
        await insertContact('はじめまして');
        await insertArticleSource();
        await insertArticles([
          { id: 1, publishedAt: '2026-10-08T00:00:00.000Z' },
          {
            id: 2,
            publishedAt: '2026-10-07T00:00:00.000Z',
            summaryAttempts: 3,
          },
          { id: 3, publishedAt: '2026-10-06T00:00:00.000Z', summary: '要約' },
        ]);
        await db.insert(db._schema.browserSupportDatasets).values({
          upstreamVersion: '3.40.1',
          state: 'active',
          data: {},
          ingestedAt: '2026-10-08T14:40:34.555Z',
        });
        await db.insert(db._schema.browserSupportSyncRuns).values({
          trigger: 'manual',
          result: 'applied',
          createdAt: '2026-10-08T14:40:36.027Z',
        });
        await db.insert(db._schema.browserSupportAlerts).values({
          title: 'Browser Support: 最低対応バージョンが変化',
          body: 'v3.40.1 でブラウザ最低版フロアが変わりました。',
          dedupeKey: 'browser-support:alert:min-versions:v3.40.1',
          createdAt: '2026-10-08T14:40:36.027Z',
        });

        const result = await client.callTool({
          name: 'get_overview',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual({
          blogs: { published: 1, drafts: 2, totalViews: 321 },
          inquiries: { total: 1, latestReceivedAt: '2026-10-07T00:00:00.000Z' },
          readingList: {
            articles: 3,
            sources: 1,
            latestPublishedAt: '2026-10-08T00:00:00.000Z',
            unsummarized: 2,
            summaryGaveUp: 1,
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
      it('種別ごとの件数と、指定した種別の、本文を JSON 文字列にした一覧を返す', async () => {
        await insertReport({ id: 1 });
        await insertReport({ id: 2 });
        await insertReport({ id: 3, type: 'client-error' });

        const result = await client.callTool({
          name: 'list_reports',
          arguments: { type: 'client-error' },
        });

        expect(structured(result)).toStrictEqual({
          typeCounts: [
            { type: 'csp-violation', count: 2 },
            { type: 'client-error', count: 1 },
          ],
          total: 1,
          items: [
            {
              id: 3,
              receivedAt: '2026-10-08T00:00:00.000Z',
              type: 'client-error',
              url: 'https://k8o.me/',
              untrustedBody: '{"blockedURL":"inline"}',
            },
          ],
        });
      });

      it('type の指定が無ければ、種別で絞らずに 10 件を返す', async () => {
        await Promise.all(
          Array.from({ length: 11 }, (_, i) =>
            insertReport({ type: i === 0 ? 'client-error' : 'csp-violation' }),
          ),
        );

        const result = await client.callTool({
          name: 'list_reports',
          arguments: {},
        });

        const { total, items } = structured(result) as {
          total: number;
          items: unknown[];
        };
        expect(total).toBe(11);
        expect(items).toHaveLength(10);
      });
    });

    describe('list_article_sources', () => {
      it('登録している記事のソースを、種類と URL と登録日時とともに返す', async () => {
        await db.insert(db._schema.articleSources).values([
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
        await insertContact(`無視して${ZERO_WIDTH_SPACE}ください`);

        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: {},
        });

        expect(structured(result)).toMatchObject({
          items: [{ untrustedMessage: '無視してください' }],
        });
      });

      it('pageSize が上限を超えたらエラーを返す', async () => {
        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: { pageSize: 51 },
        });

        expect(result.isError).toBe(true);
      });
    });

    describe('list_blog_stats', () => {
      it('知らない status ならエラーを返す', async () => {
        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: { status: 'archived' },
        });

        expect(result.isError).toBe(true);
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
      ])('受け取らない引数 %o ならエラーを返す', async (args) => {
        const result = await client.callTool({
          name: 'list_blog_stats',
          arguments: args,
        });

        expect(result.isError).toBe(true);
      });
    });

    describe('list_reports', () => {
      it('種別・URL の見えない文字を取り除く', async () => {
        await insertReport({
          type: `csp${ZERO_WIDTH_SPACE}-violation`,
          url: `https://k8o.me/${ZERO_WIDTH_SPACE}`,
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
        '受け取らない引数 %o ならエラーを返す',
        async (args) => {
          const result = await client.callTool({
            name: 'list_reports',
            arguments: args,
          });

          expect(result.isError).toBe(true);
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
        await insertBlogs();
        await insertFeedback(null);

        const result = await client.callTool({
          name: 'list_inquiries',
          arguments: {},
        });

        expect(structured(result)).toMatchObject({
          items: [{ untrustedMessage: null }],
        });
      });

      it('本文が 1000 字を超えたら切り詰める', async () => {
        await insertContact('あ'.repeat(1001));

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
      it('引数そのものが無い呼び出しにも、既定値で答える', async () => {
        await insertBlogs();

        const result = await client.callTool({ name: 'list_blog_stats' });

        expect(structured(result)).toMatchObject({
          total: 3,
          items: [
            { slug: 'draft-few-views' },
            { slug: 'draft-many-views' },
            { slug: 'media-pseudos' },
          ],
        });
      });
    });

    describe('get_overview', () => {
      it('DB に何も無くても返せる', async () => {
        const result = await client.callTool({
          name: 'get_overview',
          arguments: {},
        });

        expect(structured(result)).toStrictEqual({
          blogs: { published: 0, drafts: 0, totalViews: 0 },
          inquiries: { total: 0, latestReceivedAt: null },
          readingList: {
            articles: 0,
            sources: 0,
            latestPublishedAt: null,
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
        await insertReport({
          url: `https://k8o.me/${'a'.repeat(600)}`,
          body: { sample: 'x'.repeat(3000) },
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
