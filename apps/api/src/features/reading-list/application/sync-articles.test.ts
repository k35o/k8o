import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchArticleOg } from '../infrastructure/article-og.ts';
import { fetchBrowserReleaseItems } from '../infrastructure/browser-release-source.ts';
import { fetchDevsiteBlogItems } from '../infrastructure/devsite-blog-source.ts';
import { fetchFeedItems } from '../infrastructure/feed-source.ts';
import { fetchGithubReleaseItems } from '../infrastructure/github-release-source.ts';
import { syncArticles } from './sync-articles.ts';

vi.mock('../infrastructure/article-og.ts', () => ({
  fetchArticleOg: vi.fn(),
}));

vi.mock('../infrastructure/browser-release-source.ts', () => ({
  fetchBrowserReleaseItems: vi.fn(),
}));

vi.mock('../infrastructure/devsite-blog-source.ts', () => ({
  fetchDevsiteBlogItems: vi.fn(),
}));

vi.mock('../infrastructure/github-release-source.ts', () => ({
  fetchGithubReleaseItems: vi.fn(),
}));

vi.mock('../infrastructure/feed-source.ts', () => ({
  fetchFeedItems: vi.fn(),
}));

type SourceRow = typeof db._schema.articleSources.$inferInsert;

const source = (overrides: Partial<SourceRow> = {}): SourceRow => ({
  id: 1,
  title: 'web.dev',
  url: 'https://web.dev/feed.xml',
  type: 'feed',
  ...overrides,
});

const insertSources = async (sources: SourceRow[]): Promise<void> => {
  await db.insert(db._schema.articleSources).values(sources);
};

const insertStoredArticle = async (row: {
  url: string;
  title: string;
}): Promise<void> => {
  await db.insert(db._schema.articles).values({
    articleSourceId: 1,
    publishedAt: '2026-03-01T00:00:00.000Z',
    ...row,
  });
};

const storedArticles = (): Promise<
  Array<typeof db._schema.articles.$inferSelect>
> => db.query.articles.findMany({ orderBy: ({ id }) => id });

const storedTitles = async (): Promise<string[]> =>
  (await storedArticles()).map(({ title }) => title);

describe('syncArticles', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-03-12T00:00:00Z'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(fetchArticleOg).mockResolvedValue({
      imageUrl: null,
      description: null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('正常系', () => {
    it('ブラウザの版の一覧のソースは、版ごとの記事として追加する', async () => {
      await insertSources([
        source({
          title: 'Chrome',
          url: 'https://raw.githubusercontent.com/mdn/browser-compat-data/main/browsers/chrome.json',
          type: 'browser-releases',
        }),
      ]);
      vi.mocked(fetchBrowserReleaseItems).mockResolvedValue([
        {
          title: 'Chrome 146',
          link: 'https://chromestatus.com/release-notes/146',
          publishedAt: '2026-03-10',
        },
        {
          title: 'Chrome 100',
          link: 'https://chromestatus.com/release-notes/100',
          publishedAt: '2022-03-29',
        },
      ]);

      const result = await syncArticles();

      expect(result.newArticles).toBe(1);
      expect(fetchFeedItems).not.toHaveBeenCalled();
      await expect(storedArticles()).resolves.toMatchObject([
        {
          title: 'Chrome 146',
          url: 'https://chromestatus.com/release-notes/146',
          publishedAt: '2026-03-10T00:00:00.000Z',
        },
      ]);
    });

    it('DevSite のブログのソースは、ブログの一覧から記事を追加する', async () => {
      await insertSources([
        source({
          title: 'Chrome for Developers',
          url: 'https://developer.chrome.com/_d/dynamic_content?hl=en',
          type: 'devsite-blog',
        }),
      ]);
      vi.mocked(fetchDevsiteBlogItems).mockResolvedValue([
        {
          title: 'Chrome 146 beta',
          link: 'https://developer.chrome.com/blog/chrome-146-beta?hl=en',
          publishedAt: '2026-03-10T08:00:00.000Z',
        },
      ]);

      const result = await syncArticles();

      expect(result.newArticles).toBe(1);
      expect(fetchDevsiteBlogItems).toHaveBeenCalledWith(
        'https://developer.chrome.com/_d/dynamic_content?hl=en',
      );
      expect(fetchFeedItems).not.toHaveBeenCalled();
      await expect(storedArticles()).resolves.toMatchObject([
        {
          title: 'Chrome 146 beta',
          url: 'https://developer.chrome.com/blog/chrome-146-beta?hl=en',
          publishedAt: '2026-03-10T08:00:00.000Z',
        },
      ]);
    });

    it('ページの中の場所を指す項目は、フィードの本文を本文と説明にし、OGP を取らない', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '2.1.331',
          link: 'https://code.claude.com/docs/en/changelog#2-1-331',
          publishedAt: '2026-03-11T00:00:00Z',
          text: 'Added Code Mode support in terminal sessions.',
        },
      ]);

      await syncArticles();

      expect(fetchArticleOg).not.toHaveBeenCalled();
      await expect(storedArticles()).resolves.toMatchObject([
        {
          articleSourceId: 1,
          title: '2.1.331',
          url: 'https://code.claude.com/docs/en/changelog#2-1-331',
          publishedAt: '2026-03-11T00:00:00.000Z',
          imageUrl: null,
          description: 'Added Code Mode support in terminal sessions.',
          body: 'Added Code Mode support in terminal sessions.',
        },
      ]);
    });

    it('同じ題が並ぶフィードでは、ページの中の場所を指す項目の題をどれも本文の最初の文にする', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: 'Claude Platform release notes — March 11, 2026',
          link: 'https://platform.claude.com/docs/en/release-notes/overview#linked-billing',
          publishedAt: '2026-03-11T00:00:00Z',
          text: 'We launched Linked billing in beta. Your customers can now pay for the usage.',
        },
        {
          title: 'Claude Platform release notes — March 11, 2026',
          link: 'https://platform.claude.com/docs/en/release-notes/overview#storage-events',
          publishedAt: '2026-03-11T00:00:00Z',
          text: 'We added two event types to organization webhooks.',
        },
        {
          title: 'Claude Platform release notes — March 10, 2026',
          link: 'https://platform.claude.com/docs/en/release-notes/overview#files-api',
          publishedAt: '2026-03-10T00:00:00Z',
          text: 'We released the Files API.',
        },
      ]);

      await syncArticles();

      await expect(storedArticles()).resolves.toMatchObject([
        {
          title: 'We launched Linked billing in beta.',
          url: 'https://platform.claude.com/docs/en/release-notes/overview#linked-billing',
        },
        {
          title: 'We added two event types to organization webhooks.',
          url: 'https://platform.claude.com/docs/en/release-notes/overview#storage-events',
        },
        {
          title: 'We released the Files API.',
          url: 'https://platform.claude.com/docs/en/release-notes/overview#files-api',
        },
      ]);
    });

    it('ページの外を指す項目は、本文があっても OGP を取り、本文を持たない', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '記事',
          link: 'https://web.dev/blog/article-1',
          publishedAt: '2026-03-11T00:00:00Z',
          text: '記事の抜粋',
        },
      ]);
      vi.mocked(fetchArticleOg).mockResolvedValue({
        description: 'OGP の説明',
        imageUrl: 'https://web.dev/og.png',
      });

      await syncArticles();

      await expect(storedArticles()).resolves.toMatchObject([
        {
          imageUrl: 'https://web.dev/og.png',
          description: 'OGP の説明',
          body: null,
        },
      ]);
    });

    it('GitHub のリリースのソースは、ソースの名前を題に使う版の一覧から記事を追加する', async () => {
      await insertSources([
        source({
          title: 'Zod',
          url: 'https://github.com/colinhacks/zod/releases.atom',
          type: 'github-releases',
        }),
      ]);
      vi.mocked(fetchGithubReleaseItems).mockResolvedValue([
        {
          title: 'Zod 4.6',
          link: 'https://github.com/colinhacks/zod/releases/tag/v4.6.0',
          publishedAt: '2026-03-10T00:00:00.000Z',
        },
      ]);

      const result = await syncArticles();

      expect(result.newArticles).toBe(1);
      expect(fetchGithubReleaseItems).toHaveBeenCalledWith(
        'https://github.com/colinhacks/zod/releases.atom',
        'Zod',
      );
      await expect(storedArticles()).resolves.toMatchObject([
        {
          title: 'Zod 4.6',
          url: 'https://github.com/colinhacks/zod/releases/tag/v4.6.0',
        },
      ]);
    });

    it('新しい記事をDBに追加する', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '新しい記事',
          link: 'https://web.dev/blog/new-article',
          publishedAt: '2026-03-10T00:00:00Z',
        },
      ]);

      const result = await syncArticles();

      expect(result.newArticles).toBe(1);
      expect(result.updatedArticles).toBe(0);
      expect(result.failedSources).toHaveLength(0);
      await expect(storedTitles()).resolves.toStrictEqual(['新しい記事']);
    });

    it('新規記事に取得した OGP（画像・説明）を保存する', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '新しい記事',
          link: 'https://web.dev/blog/new-article',
          publishedAt: '2026-03-10T00:00:00Z',
        },
      ]);
      vi.mocked(fetchArticleOg).mockResolvedValue({
        description: 'OGの説明',
        imageUrl: 'https://web.dev/og.png',
      });

      await syncArticles();

      expect(fetchArticleOg).toHaveBeenCalledWith(
        'https://web.dev/blog/new-article',
      );
      await expect(storedArticles()).resolves.toMatchObject([
        {
          url: 'https://web.dev/blog/new-article',
          imageUrl: 'https://web.dev/og.png',
          description: 'OGの説明',
        },
      ]);
    });

    it('OGP が取得できなかった新規記事は imageUrl/description を null で保存する', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '新しい記事',
          link: 'https://web.dev/blog/new-article',
          publishedAt: '2026-03-10T00:00:00Z',
        },
      ]);

      await syncArticles();

      await expect(storedArticles()).resolves.toMatchObject([
        {
          url: 'https://web.dev/blog/new-article',
          imageUrl: null,
          description: null,
        },
      ]);
    });

    it('ソースがない場合は何も追加しない', async () => {
      const result = await syncArticles();

      expect(result.newArticles).toBe(0);
      expect(result.updatedArticles).toBe(0);
      expect(result.failedSources).toHaveLength(0);
      await expect(storedTitles()).resolves.toStrictEqual([]);
    });

    it('複数ソースから並列に取得する', async () => {
      await insertSources([
        source(),
        source({ id: 2, title: 'Zenn', url: 'https://zenn.dev/feed' }),
      ]);
      vi.mocked(fetchFeedItems)
        .mockResolvedValueOnce([
          {
            title: 'web.dev記事',
            link: 'https://web.dev/blog/article-1',
            publishedAt: '2026-03-11T00:00:00Z',
          },
        ])
        .mockResolvedValueOnce([
          {
            title: 'Zenn記事',
            link: 'https://zenn.dev/article-1',
            publishedAt: '2026-03-10T00:00:00Z',
          },
        ]);

      const result = await syncArticles();

      expect(result.newArticles).toBe(2);
      await expect(storedTitles()).resolves.toStrictEqual([
        'web.dev記事',
        'Zenn記事',
      ]);
    });

    it('既存記事のtitleが変わっていたら更新する', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '更新されたタイトル',
          link: 'https://web.dev/blog/existing',
          publishedAt: '2026-03-10T00:00:00Z',
        },
      ]);
      await insertStoredArticle({
        url: 'https://web.dev/blog/existing',
        title: '古いタイトル',
      });

      const result = await syncArticles();

      expect(result.newArticles).toBe(0);
      expect(result.updatedArticles).toBe(1);
      await expect(storedTitles()).resolves.toStrictEqual([
        '更新されたタイトル',
      ]);
    });

    it('titleが同じ場合は更新しない', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '同じタイトル',
          link: 'https://web.dev/blog/existing',
          publishedAt: '2026-03-10T00:00:00Z',
        },
      ]);
      await insertStoredArticle({
        url: 'https://web.dev/blog/existing',
        title: '同じタイトル',
      });

      const result = await syncArticles();

      expect(result.newArticles).toBe(0);
      expect(result.updatedArticles).toBe(0);
      await expect(storedTitles()).resolves.toStrictEqual(['同じタイトル']);
    });

    describe('フィルタリング', () => {
      it('3ヶ月より前の記事はスキップする', async () => {
        await insertSources([source()]);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          {
            title: '古い記事',
            link: 'https://web.dev/blog/old',
            publishedAt: '2025-11-01T00:00:00Z',
          },
          {
            title: '新しい記事',
            link: 'https://web.dev/blog/new',
            publishedAt: '2026-03-10T00:00:00Z',
          },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
      });

      it('非 ISO 形式の publishedAt は ISO 8601 に正規化して保存する', async () => {
        await insertSources([source()]);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          {
            title: 'RFC 2822 日付の記事',
            link: 'https://web.dev/blog/rfc2822',
            publishedAt: 'Tue, 10 Mar 2026 09:30:00 GMT',
          },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
        await expect(storedArticles()).resolves.toMatchObject([
          {
            url: 'https://web.dev/blog/rfc2822',
            publishedAt: '2026-03-10T09:30:00.000Z',
          },
        ]);
      });

      it('既にDBに存在するURLの記事は追加しない', async () => {
        await insertSources([source()]);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          {
            title: '既存の記事',
            link: 'https://web.dev/blog/existing',
            publishedAt: '2026-03-10T00:00:00Z',
          },
          {
            title: '新規の記事',
            link: 'https://web.dev/blog/new',
            publishedAt: '2026-03-11T00:00:00Z',
          },
        ]);
        await insertStoredArticle({
          url: 'https://web.dev/blog/existing',
          title: '既存の記事',
        });

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
      });
    });
  });

  describe('エッジケース', () => {
    it('題にする最初の文が 120 字を超えたら、119 字で切って省略記号を付ける', async () => {
      await insertSources([source()]);
      const longSentence = `We launched ${'a'.repeat(200)}.`;
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: 'Release notes',
          link: 'https://example.com/notes#a',
          publishedAt: '2026-03-11T00:00:00Z',
          text: longSentence,
        },
        {
          title: 'Release notes',
          link: 'https://example.com/notes#b',
          publishedAt: '2026-03-11T00:00:00Z',
          text: 'We fixed a bug.',
        },
      ]);

      await syncArticles();

      await expect(storedArticles()).resolves.toMatchObject([
        {
          title: `We launched ${'a'.repeat(107)}…`,
          url: 'https://example.com/notes#a',
        },
        { url: 'https://example.com/notes#b' },
      ]);
    });

    it('本文が 300 字を超えたら、説明には 299 字で切って省略記号を付け、本文は全文を残す', async () => {
      await insertSources([source()]);
      const text = 'a'.repeat(500);
      vi.mocked(fetchFeedItems).mockResolvedValue([
        {
          title: '2.1.331',
          link: 'https://code.claude.com/docs/en/changelog#2-1-331',
          publishedAt: '2026-03-11T00:00:00Z',
          text,
        },
      ]);

      await syncArticles();

      await expect(storedArticles()).resolves.toMatchObject([
        {
          description: `${'a'.repeat(299)}…`,
          body: text,
        },
      ]);
    });

    describe('フィルタリング', () => {
      it('同一同期内で重複する URL は1件だけ追加する', async () => {
        await insertSources([source()]);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          {
            title: '記事',
            link: 'https://web.dev/blog/dup',
            publishedAt: '2026-03-10T00:00:00Z',
          },
          {
            title: '記事（重複配信）',
            link: 'https://web.dev/blog/dup',
            publishedAt: '2026-03-11T00:00:00Z',
          },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
        await expect(storedArticles()).resolves.toMatchObject([
          { url: 'https://web.dev/blog/dup' },
        ]);
      });
    });
  });

  describe('異常系', () => {
    describe('URL の変わった投稿', () => {
      const MOVED = {
        title: 'Availability report',
        link: 'https://blog.github.com/news/availability-report/',
        publishedAt: '2026-03-10T17:00:00Z',
      };

      beforeEach(async () => {
        await insertSources([source({ id: 5, title: 'GitHub Blog' })]);
        await db.insert(db._schema.articles).values({
          articleSourceId: 5,
          title: 'Availability report',
          url: 'https://github.blog/news/availability-report/',
          publishedAt: '2026-03-10T17:00:00.000Z',
        });
      });

      it('出どころ・題・日時が保存済みの記事と同じなら、URL が違っても追加しない', async () => {
        vi.mocked(fetchFeedItems).mockResolvedValue([MOVED]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(0);
        await expect(storedArticles()).resolves.toHaveLength(1);
        expect(fetchArticleOg).not.toHaveBeenCalled();
      });

      it('1 つのフィードが同じ投稿を 2 つの URL で配ったら、先の 1 件だけを追加する', async () => {
        await db.delete(db._schema.articles);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          MOVED,
          { ...MOVED, link: 'https://blog.github.com/news/report/' },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
        await expect(storedArticles()).resolves.toMatchObject([
          { url: MOVED.link },
        ]);
      });

      it.each([
        ['日時', { ...MOVED, publishedAt: '2026-03-10T17:00:01Z' }],
        ['題', { ...MOVED, title: 'Availability report: March' }],
      ])('%sが違えば、別の記事として追加する', async (_, item) => {
        vi.mocked(fetchFeedItems).mockResolvedValue([item]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
      });

      it('出どころが違えば、別の記事として追加する', async () => {
        await insertSources([
          source({
            id: 6,
            title: 'GitHub Changelog',
            url: 'https://github.blog/changelog/feed/',
          }),
        ]);
        vi.mocked(fetchFeedItems).mockImplementation((url) =>
          Promise.resolve(
            url === 'https://github.blog/changelog/feed/' ? [MOVED] : [],
          ),
        );

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
      });

      it('ページの中の場所を指す項目は、題と日時が同じでも、別の記事として追加する', async () => {
        vi.mocked(fetchFeedItems).mockResolvedValue([
          {
            ...MOVED,
            link: 'https://blog.github.com/changelog#a',
            text: '本文 a',
          },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
      });
    });

    it('フィード取得に失敗したソースを報告する', async () => {
      await insertSources([source()]);
      vi.mocked(fetchFeedItems).mockRejectedValue(new Error('Network error'));

      const result = await syncArticles();

      expect(result.newArticles).toBe(0);
      expect(result.failedSources).toStrictEqual(['web.dev']);
    });

    it('一部のソースが失敗しても他のソースは処理を続ける', async () => {
      await insertSources([
        source({
          title: '失敗するソース',
          url: 'https://fail.example.com/feed',
        }),
        source({
          id: 2,
          title: '成功するソース',
          url: 'https://success.example.com/feed',
        }),
      ]);
      vi.mocked(fetchFeedItems)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce([
          {
            title: '成功した記事',
            link: 'https://success.example.com/article',
            publishedAt: '2026-03-10T00:00:00Z',
          },
        ]);

      const result = await syncArticles();

      expect(result.newArticles).toBe(1);
      expect(result.failedSources).toStrictEqual(['失敗するソース']);
    });

    describe('フィルタリング', () => {
      it('title・link・publishedAtのいずれかが欠けている記事はスキップする', async () => {
        await insertSources([source()]);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          { title: 'タイトルのみ', link: undefined, publishedAt: undefined },
          {
            title: undefined,
            link: 'https://web.dev/blog/no-title',
            publishedAt: '2026-03-10T00:00:00Z',
          },
          {
            title: '日付なし',
            link: 'https://web.dev/blog/no-date',
            publishedAt: undefined,
          },
          {
            title: '完全な記事',
            link: 'https://web.dev/blog/complete',
            publishedAt: '2026-03-10T00:00:00Z',
          },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
      });

      it('publishedAt がパース不能な記事はスキップする', async () => {
        await insertSources([source()]);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          {
            title: 'パース不能な日付',
            link: 'https://web.dev/blog/bad-date',
            publishedAt: 'not a parsable date',
          },
          {
            // sanitizeFeedDates が不正な Atom 日付を空文字化した場合の経路
            title: '空文字の日付',
            link: 'https://web.dev/blog/empty-date',
            publishedAt: '',
          },
          {
            title: '正常な記事',
            link: 'https://web.dev/blog/ok',
            publishedAt: '2026-03-10T00:00:00Z',
          },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
        await expect(storedArticles()).resolves.toMatchObject([
          { url: 'https://web.dev/blog/ok' },
        ]);
      });

      it('https 以外のスキームの link はスキップして保存しない', async () => {
        await insertSources([source()]);
        vi.mocked(fetchFeedItems).mockResolvedValue([
          {
            title: 'XSS を狙う記事',
            // oxlint-disable-next-line no-script-url -- 弾かれる不正入力として渡す
            link: 'javascript:alert(1)',
            publishedAt: '2026-03-10T00:00:00Z',
          },
          {
            title: 'http の記事',
            link: 'http://web.dev/blog/http-only',
            publishedAt: '2026-03-10T00:00:00Z',
          },
          {
            title: '正常な記事',
            link: 'https://web.dev/blog/safe',
            publishedAt: '2026-03-10T00:00:00Z',
          },
        ]);

        const result = await syncArticles();

        expect(result.newArticles).toBe(1);
        await expect(storedArticles()).resolves.toMatchObject([
          { url: 'https://web.dev/blog/safe' },
        ]);
      });
    });
  });
});
