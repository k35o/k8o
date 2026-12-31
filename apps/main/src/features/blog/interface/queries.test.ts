import { isNotFound } from '@k8ordo/framework';
import { getDraftBlogs, getPublishedBlogs } from '@repo/api/build-data';
import type { SiteBlog } from '@repo/api/build-data';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  removeArticles,
  writeArticle,
  writeCoverImage,
} from '@/features/blog/testing/article-files';
import { getTalks } from '@/features/talks/interface/queries';

import {
  findBlogContent,
  findBlogDemoDocument,
  findBlogDemoScript,
  findBlogMarkdown,
  findBlogOg,
  getBlogContent,
  getBlogContents,
  getBlogDemoNames,
  getBlogsByTags,
  getFeatureBlogMap,
} from './queries';

vi.mock('@repo/api/build-data', () => ({
  getPublishedBlogs: vi.fn(),
  getDraftBlogs: vi.fn(() => Promise.resolve([])),
}));
vi.mock('@/features/talks/interface/queries', () => ({
  getTalks: vi.fn(() => Promise.resolve([])),
}));
vi.mock(
  '@repo/blog/path',
  () => import('@/features/blog/testing/article-files'),
);
// ビルドが束ねる JS は、vite.config のプラグインだけが作る
vi.mock('virtual:blog-demo-scripts', () => ({
  findDemoScript: (slug: string, name: string) => `bundled(${slug}/${name})`,
}));

const CSS = { id: 3, name: 'CSS' };
const BASELINE = { id: 5, name: 'Baseline' };
const REACT = { id: 7, name: 'React' };
const COLOR = { id: 8, name: 'color' };

const published = (
  id: number,
  slug: string,
  tags: SiteBlog['tags'] = [],
): SiteBlog => ({
  id,
  slug,
  tags,
});

// 記事を解説に持つトーク。slidesHref はデッキのあるトークだけが持つ
const talkOf = (
  blogId: number,
  slidesHref: string | null,
): Awaited<ReturnType<typeof getTalks>>[number] => ({
  id: 9,
  title: 'トーク',
  eventUrl: 'https://example.com/event',
  eventName: 'イベント',
  eventDate: '2026-01-01',
  eventLocation: null,
  blog: { id: blogId, slug: 'blog' },
  tags: [],
  deckSlug: slidesHref === null ? null : 'talk',
  cover: null,
  slidesHref,
});

type ArticleFile = NonNullable<Parameters<typeof writeArticle>[1]>;

// 公開済みの記事の一覧を決め、それぞれの MDX を書く。files で null にした記事は MDX が無い
const publish = async (
  blogs: SiteBlog[],
  files: Readonly<Record<string, ArticleFile | null>> = {},
): Promise<void> => {
  vi.mocked(getPublishedBlogs).mockResolvedValue(blogs);
  await Promise.all(
    blogs.map(async ({ slug }) => {
      const file = files[slug];
      if (file !== null) {
        await writeArticle(slug, file);
      }
    }),
  );
};

afterEach(removeArticles);

describe('getBlogContents', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(getDraftBlogs).mockReset();
  });

  describe('正常系', () => {
    it('dev では、下書きの記事も公開済みの記事と同じく MDX の createdAt の新しい順に並べる', async () => {
      await publish([published(1, 'blog-a')]);
      vi.mocked(getDraftBlogs).mockResolvedValue([published(2, 'draft-b')]);
      await writeArticle('draft-b', { createdAt: '2026-03-01T00:00:00.000Z' });

      await expect(
        getBlogContents().then((blogs) => blogs.map((blog) => blog.slug)),
      ).resolves.toStrictEqual(['draft-b', 'blog-a']);
    });

    it('ビルドでは下書きの記事を挙げない', async () => {
      vi.stubEnv('DEV', false);
      await publish([published(1, 'blog-a')]);
      vi.mocked(getDraftBlogs).mockResolvedValue([published(2, 'draft-b')]);
      await writeArticle('draft-b');

      await expect(
        getBlogContents().then((blogs) => blogs.map((blog) => blog.slug)),
      ).resolves.toStrictEqual(['blog-a']);
    });

    it('MDX の createdAt の新しい順に、タグの名前・MDX の題と日付・cover を付けて返す', async () => {
      await publish(
        [published(2, 'blog-b', [CSS, BASELINE]), published(1, 'blog-a')],
        {
          'blog-a': {
            createdAt: '2026-02-01T00:00:00.000Z',
            cover: { lang: 'js', code: 'a;' },
          },
        },
      );

      await expect(getBlogContents()).resolves.toStrictEqual([
        {
          id: 1,
          slug: 'blog-a',
          tags: [],
          title: '題 blog-a',
          description: null,
          createdAt: '2026-02-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
          cover: { kind: 'code', lang: 'js', code: 'a;' },
        },
        {
          id: 2,
          slug: 'blog-b',
          tags: ['CSS', 'Baseline'],
          title: '題 blog-b',
          description: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
          cover: { kind: 'image' },
        },
      ]);
    });
  });

  describe('異常系', () => {
    it('DB では公開済みでも MDX が無い記事は挙げない', async () => {
      await publish([published(1, 'blog-a'), published(2, 'missing-blog')], {
        'missing-blog': null,
      });

      const result = await getBlogContents();

      expect(result.map((blog) => blog.slug)).toStrictEqual(['blog-a']);
    });

    it('api が DB を読めないときは空にせず失敗させる', async () => {
      vi.mocked(getPublishedBlogs).mockRejectedValue(
        new Error('DB に繋がらない'),
      );

      await expect(getBlogContents()).rejects.toThrow('DB に繋がらない');
    });
  });

  describe('エッジケース', () => {
    it('MDX の createdAt が同じ記事は、api の一覧の並びのまま返す', async () => {
      await publish([published(2, 'blog-b'), published(1, 'blog-a')]);

      await expect(
        getBlogContents().then((blogs) => blogs.map((blog) => blog.slug)),
      ).resolves.toStrictEqual(['blog-b', 'blog-a']);
    });
  });
});

describe('findBlogContent', () => {
  describe('正常系', () => {
    it('一覧の記事を、タグの ID と名前つきで返す。デッキの無いトークの記事は、スライドのリンク先を持たない', async () => {
      await publish([published(1, 'blog-a', [CSS])]);
      vi.mocked(getTalks).mockResolvedValueOnce([talkOf(1, null)]);

      await expect(findBlogContent('blog-a')).resolves.toStrictEqual({
        id: 1,
        slug: 'blog-a',
        tags: [CSS],
        slidesHref: null,
        title: '題 blog-a',
        description: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
      });
    });

    it('記事を解説に持つトークのうち、デッキのあるトークのスライドへリンクする', async () => {
      await publish([published(1, 'blog-a')]);
      vi.mocked(getTalks).mockResolvedValueOnce([
        talkOf(2, '/talks/other'),
        talkOf(1, null),
        talkOf(1, '/talks/panda'),
      ]);

      const blog = await findBlogContent('blog-a');

      expect(blog?.slidesHref).toBe('/talks/panda');
    });
  });

  describe('異常系', () => {
    it('一覧に無い記事（下書き・存在しない）は null を返す', async () => {
      await publish([published(1, 'blog-a')]);

      await expect(findBlogContent('draft-blog')).resolves.toBeNull();
    });

    it('DB では公開済みでも MDX が無い記事は null を返す', async () => {
      await publish([published(1, 'missing-blog')], { 'missing-blog': null });

      await expect(findBlogContent('missing-blog')).resolves.toBeNull();
    });
  });
});

describe('findBlogOg', () => {
  describe('正常系', () => {
    it('コードの cover は、題と一緒にそのまま返す', async () => {
      await publish([published(1, 'with-code')], {
        'with-code': { cover: { lang: 'js', code: 'a;' } },
      });

      await expect(findBlogOg('with-code')).resolves.toStrictEqual({
        title: '題 with-code',
        cover: { kind: 'code', lang: 'js', code: 'a;' },
      });
    });

    it('画像の cover は、題と一緒に、画像を data URL にして返す', async () => {
      await publish([published(2, 'with-image')]);
      await writeCoverImage('with-image', 'png');

      await expect(findBlogOg('with-image')).resolves.toStrictEqual({
        title: '題 with-image',
        cover: { kind: 'image', src: 'data:image/png;base64,cG5n' },
      });
    });
  });

  describe('異常系', () => {
    it('一覧に無い記事は null を返す', async () => {
      await publish([]);
      await writeArticle('draft-blog');

      await expect(findBlogOg('draft-blog')).resolves.toBeNull();
    });
  });
});

describe('getBlogContent', () => {
  describe('異常系', () => {
    it('一覧に無い記事は notFound() で 404 にする', async () => {
      await publish([]);

      await expect(getBlogContent('draft-blog')).rejects.toSatisfy(isNotFound);
    });
  });
});

describe('findBlogMarkdown', () => {
  describe('正常系', () => {
    it('一覧の記事は markdown を返す', async () => {
      await publish([published(1, 'blog-a')], {
        'blog-a': { body: '## 導入\n\n本文' },
      });

      await expect(findBlogMarkdown('blog-a')).resolves.toBe(
        '## 導入\n\n本文\n',
      );
    });
  });

  describe('異常系', () => {
    it('MDX があっても、一覧に無い記事（下書き）は null を返す', async () => {
      await publish([]);
      await writeArticle('draft-blog');

      await expect(findBlogMarkdown('draft-blog')).resolves.toBeNull();
    });
  });
});

const DOTS = `\`\`\`html demo="dots"
<ul></ul>
\`\`\``;
const DOTS_WITH_JS = `${DOTS}

\`\`\`js demo="dots"
console.log(1);
\`\`\``;
const COUNTER = `\`\`\`tsx demo="counter"
export default function App() { return null; }
\`\`\``;

const scriptSrcOf = (document: string | null): string | undefined =>
  /<script[^>]*\ssrc="(?<src>[^"]+)"/u.exec(document ?? '')?.groups?.['src'];

describe('getBlogDemoNames', () => {
  describe('正常系', () => {
    it('記事の動く例の名前を返す', async () => {
      await writeArticle('blog-a', { body: `${DOTS}\n\n${COUNTER}` });

      await expect(getBlogDemoNames('blog-a')).resolves.toStrictEqual([
        'dots',
        'counter',
      ]);
    });
  });

  describe('エッジケース', () => {
    it('動く例の無い記事は空を返す', async () => {
      await writeArticle('blog-a', { body: '本文' });

      await expect(getBlogDemoNames('blog-a')).resolves.toStrictEqual([]);
    });
  });
});

describe('findBlogDemoDocument', () => {
  describe('正常系', () => {
    it.each([
      { name: 'dots', body: DOTS_WITH_JS },
      { name: 'counter', body: COUNTER },
    ])(
      '一覧の記事の、名前の合う例（$name）の文書を、例の js の URL を入れて返す',
      async ({ name, body }) => {
        await publish([published(1, 'blog-a')], { 'blog-a': { body } });

        const document = await findBlogDemoDocument('blog-a', name);

        expect(scriptSrcOf(document)).toBe(
          `https://k8o-demo-origin.invalid/blog/blog-a/demos/${name}/script.js`,
        );
      },
    );
  });

  describe('異常系', () => {
    it('例があっても、一覧に無い記事（下書き）は null を返す', async () => {
      await publish([]);
      await writeArticle('draft-blog', { body: DOTS_WITH_JS });

      await expect(
        findBlogDemoDocument('draft-blog', 'dots'),
      ).resolves.toBeNull();
    });

    it('記事に無い名前の例は null を返す', async () => {
      await publish([published(1, 'blog-a')], { 'blog-a': { body: DOTS } });

      await expect(
        findBlogDemoDocument('blog-a', 'missing'),
      ).resolves.toBeNull();
    });
  });

  describe('エッジケース', () => {
    it('js の無い例の文書には、js の URL を入れない', async () => {
      await publish([published(1, 'blog-a')], { 'blog-a': { body: DOTS } });

      const document = await findBlogDemoDocument('blog-a', 'dots');

      expect(document).toContain('<ul></ul>');
      expect(scriptSrcOf(document)).toBeUndefined();
    });
  });
});

describe('findBlogDemoScript', () => {
  describe('正常系', () => {
    it.each([
      {
        what: '例の js をそのまま',
        name: 'dots',
        body: DOTS_WITH_JS,
        script: 'console.log(1);',
      },
      {
        what: 'tsx の例は、ビルドが React ごと束ねた JS を',
        name: 'counter',
        body: COUNTER,
        script: 'bundled(blog-a/counter)',
      },
    ])('$what返す', async ({ name, body, script }) => {
      await publish([published(1, 'blog-a')], { 'blog-a': { body } });

      await expect(findBlogDemoScript('blog-a', name)).resolves.toBe(script);
    });
  });

  describe('異常系', () => {
    it('例があっても、一覧に無い記事（下書き）は null を返す', async () => {
      await publish([]);
      await writeArticle('draft-blog', { body: DOTS_WITH_JS });

      await expect(
        findBlogDemoScript('draft-blog', 'dots'),
      ).resolves.toBeNull();
    });
  });
});

describe('getBlogsByTags', () => {
  describe('正常系', () => {
    it('タグを共有する記事を、題・説明・公開日つきで返す', async () => {
      await publish([
        published(3, 'no-tag', [REACT]),
        published(2, 'shared', [CSS]),
        published(1, 'current', [CSS]),
      ]);

      await expect(getBlogsByTags('current')).resolves.toStrictEqual([
        {
          id: 2,
          slug: 'shared',
          title: '題 shared',
          description: null,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ]);
    });

    it('多くの記事に付くタグを2つ共有する記事より、珍しいタグを1つ共有する記事を先に返す', async () => {
      await publish([
        published(6, 'common', [CSS, BASELINE]),
        published(5, 'rare', [COLOR]),
        published(4, 'filler-a', [CSS, BASELINE]),
        published(3, 'filler-b', [CSS, BASELINE]),
        published(2, 'filler-c', [CSS, BASELINE]),
        published(1, 'current', [CSS, BASELINE, COLOR]),
      ]);

      const result = await getBlogsByTags('current');

      expect(result.map((blog) => blog.slug)).toStrictEqual([
        'rare',
        'common',
        'filler-a',
        'filler-b',
        'filler-c',
      ]);
    });

    it('共有するタグが同じなら、一覧の並び（新しい順）のまま 6 件までを返す', async () => {
      await publish([
        ...Array.from({ length: 8 }, (_, index) =>
          published(10 - index, `blog-${(10 - index).toString()}`, [CSS]),
        ),
        published(1, 'current', [CSS, REACT]),
      ]);

      const result = await getBlogsByTags('current');

      expect(result.map((blog) => blog.slug)).toStrictEqual([
        'blog-10',
        'blog-9',
        'blog-8',
        'blog-7',
        'blog-6',
        'blog-5',
      ]);
    });
  });

  describe('異常系', () => {
    it('MDX の無い記事を外したうえで 6 件を選ぶ', async () => {
      await publish(
        [
          ...Array.from({ length: 7 }, (_, index) =>
            published(10 - index, `blog-${(10 - index).toString()}`, [CSS]),
          ),
          published(1, 'current', [CSS]),
        ],
        { 'blog-10': null },
      );

      const result = await getBlogsByTags('current');

      expect(result.map((blog) => blog.slug)).toStrictEqual([
        'blog-9',
        'blog-8',
        'blog-7',
        'blog-6',
        'blog-5',
        'blog-4',
      ]);
    });
  });

  describe('エッジケース', () => {
    it('一覧に無い記事なら空の配列を返す', async () => {
      await publish([published(2, 'blog-b', [CSS])]);

      await expect(getBlogsByTags('missing-blog')).resolves.toStrictEqual([]);
    });
  });
});

describe('getFeatureBlogMap', () => {
  describe('正常系', () => {
    it('MDX の featureIds から、機能ごとに記事の slug と題を引ける表を返す', async () => {
      await publish([published(2, 'blog-b'), published(1, 'blog-a')], {
        'blog-a': { featureIds: ['popover'] },
        'blog-b': { featureIds: ['anchor'] },
      });

      await expect(getFeatureBlogMap()).resolves.toStrictEqual({
        anchor: { slug: 'blog-b', title: '題 blog-b' },
        popover: { slug: 'blog-a', title: '題 blog-a' },
      });
    });
  });
});
