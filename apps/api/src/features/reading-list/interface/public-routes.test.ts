import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../../index.ts';
import { DAILY_CACHE_CONTROL } from '../../../shared/http/testing.ts';
import {
  findDigestsSince,
  findLatestDigestBetween,
} from '../infrastructure/digest-repository.ts';
import {
  findArticleSummaries,
  findRecentArticles,
} from '../infrastructure/reading-list-repository.ts';

// app はほかの機能の repository も読み込み、DB のクライアントを作ってしまうので、空の db に差し替える
vi.mock('@repo/database', () => ({ db: {} }));
vi.mock('../infrastructure/reading-list-repository.ts', () => ({
  findArticleSummaries: vi.fn(),
  findRecentArticles: vi.fn(),
}));
vi.mock('../infrastructure/digest-repository.ts', () => ({
  findDigestsSince: vi.fn(),
  findLatestDigestBetween: vi.fn(),
}));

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

const readingListEtag = async (): Promise<string> => {
  const res = await app.request('/public/reading-list');
  return String(res.headers.get('etag'));
};

describe('/public/reading-list', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
    vi.mocked(findRecentArticles).mockResolvedValue([
      SUMMARIZED_ARTICLE,
      DESCRIBED_ARTICLE,
      BARE_ARTICLE,
    ]);
    vi.mocked(findDigestsSince).mockResolvedValue([]);
    vi.mocked(findLatestDigestBetween).mockResolvedValue({
      date: '2026-07-17',
      overview: 'ブラウザの説明の日。',
      picks: [{ articleId: 11, reason: '仕様が固まった。' }],
      topics: [],
    });
    vi.mocked(findArticleSummaries).mockResolvedValue([
      { id: 10, summary: '要約 <b>' },
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    describe('GET /public/reading-list', () => {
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
  });

  describe('異常系', () => {
    describe('GET /public/reading-list', () => {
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
    describe('GET /public/reading-list', () => {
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
