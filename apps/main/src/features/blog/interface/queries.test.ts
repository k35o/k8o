import { isNotFound } from '@k8ordo/framework';
import { getDraftBlogs, getPublishedBlogs } from '@repo/api/build-data';
import type { SiteBlog } from '@repo/api/build-data';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findBlogMetadata } from '@/features/blog/application/blog';
import { readBlogCoverImage } from '@/features/blog/application/cover-image';
import { getBlogDemos } from '@/features/blog/application/demos';
import { getMarkdown } from '@/features/blog/application/markdown';
import { getTalks } from '@/features/talks/interface/queries';
import type { Cover } from '@/shared/mdx/frontmatter';

import {
  findBlogContent,
  findBlogDemoDocument,
  findBlogDemoScript,
  findBlogMarkdown,
  getBlogContent,
  getBlogContents,
  getBlogDemoNames,
  getBlogOgCover,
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
vi.mock('@/features/blog/application/blog', () => ({
  findBlogMetadata: vi.fn(),
  getBlogToc: vi.fn(),
}));
vi.mock('@/features/blog/application/cover-image', () => ({
  readBlogCoverImage: vi.fn(),
}));
vi.mock('@/features/blog/application/markdown', () => ({
  getMarkdown: vi.fn(),
}));
vi.mock('@/features/blog/application/demos', () => ({
  getBlogDemos: vi.fn(),
}));
vi.mock('@/features/blog/application/demo-document', () => ({
  buildDemoDocument: ({
    name,
    scriptPath,
  }: {
    name: string;
    scriptPath: string | undefined;
  }) => `${name}: ${String(scriptPath)}`,
}));
vi.mock('@/features/blog/application/demo-scripts', () => ({
  getBundledDemoScript: (slug: string, name: string) =>
    `bundled(${slug}/${name})`,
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

// MDX の frontmatter。missing に挙げた記事は MDX が無い
const mockMetadata = (
  missing: readonly string[] = [],
  featureIds: Readonly<Record<string, string[]>> = {},
  createdAts: Readonly<Record<string, string>> = {},
  covers: Readonly<Record<string, Cover>> = {},
): void => {
  vi.mocked(findBlogMetadata).mockImplementation((slug) =>
    Promise.resolve(
      missing.includes(slug)
        ? null
        : {
            title: `題 ${slug}`,
            description: null,
            createdAt: createdAts[slug] ?? '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-02T00:00:00.000Z',
            featureIds: featureIds[slug],
            cover: covers[slug] ?? null,
          },
    ),
  );
};

describe('getBlogContents', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(getDraftBlogs).mockReset();
  });

  describe('正常系', () => {
    it('dev では、下書きの記事も公開済みの記事と同じく MDX の createdAt の新しい順に並べる', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      vi.mocked(getDraftBlogs).mockResolvedValue([published(2, 'draft-b')]);
      mockMetadata([], {}, { 'draft-b': '2026-03-01T00:00:00.000Z' });
      vi.mocked(getMarkdown).mockResolvedValue('本文');

      await expect(
        getBlogContents().then((blogs) => blogs.map((blog) => blog.slug)),
      ).resolves.toStrictEqual(['draft-b', 'blog-a']);
    });

    it('ビルドでは下書きの記事を挙げない', async () => {
      vi.stubEnv('DEV', false);
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      vi.mocked(getDraftBlogs).mockResolvedValue([published(2, 'draft-b')]);
      mockMetadata();
      vi.mocked(getMarkdown).mockResolvedValue('本文');

      await expect(
        getBlogContents().then((blogs) => blogs.map((blog) => blog.slug)),
      ).resolves.toStrictEqual(['blog-a']);
    });

    it('MDX の createdAt の新しい順に、タグの名前・MDX の題と日付・読了時間を付けて返す', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(2, 'blog-b', [CSS, BASELINE]),
        published(1, 'blog-a'),
      ]);
      mockMetadata([], {}, { 'blog-a': '2026-02-01T00:00:00.000Z' });
      vi.mocked(getMarkdown).mockResolvedValue('本文');

      await expect(getBlogContents()).resolves.toStrictEqual([
        {
          id: 1,
          slug: 'blog-a',
          tags: [],
          title: '題 blog-a',
          description: null,
          createdAt: '2026-02-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
          readingTime: 1,
        },
        {
          id: 2,
          slug: 'blog-b',
          tags: ['CSS', 'Baseline'],
          title: '題 blog-b',
          description: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
          readingTime: 1,
        },
      ]);
    });
  });

  describe('異常系', () => {
    it('DB では公開済みでも MDX が無い記事は挙げない', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(1, 'blog-a'),
        published(2, 'missing-blog'),
      ]);
      mockMetadata(['missing-blog']);
      vi.mocked(getMarkdown).mockResolvedValue('本文');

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
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(2, 'blog-b'),
        published(1, 'blog-a'),
      ]);
      mockMetadata();
      vi.mocked(getMarkdown).mockResolvedValue('本文');

      await expect(
        getBlogContents().then((blogs) => blogs.map((blog) => blog.slug)),
      ).resolves.toStrictEqual(['blog-b', 'blog-a']);
    });
  });
});

describe('findBlogContent', () => {
  describe('正常系', () => {
    it('一覧の記事を、タグの ID と名前つきで返す。デッキの無いトークの記事は、スライドのリンク先を持たない', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(1, 'blog-a', [CSS]),
      ]);
      vi.mocked(getTalks).mockResolvedValueOnce([talkOf(1, null)]);
      mockMetadata();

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
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      vi.mocked(getTalks).mockResolvedValueOnce([
        talkOf(2, '/talks/other'),
        talkOf(1, null),
        talkOf(1, '/talks/panda'),
      ]);
      mockMetadata();

      const blog = await findBlogContent('blog-a');

      expect(blog?.slidesHref).toBe('/talks/panda');
    });
  });

  describe('異常系', () => {
    it('一覧に無い記事（下書き・存在しない）は null を返す', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      mockMetadata();

      await expect(findBlogContent('draft-blog')).resolves.toBeNull();
    });

    it('DB では公開済みでも MDX が無い記事は null を返す', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(1, 'missing-blog'),
      ]);
      mockMetadata(['missing-blog']);

      await expect(findBlogContent('missing-blog')).resolves.toBeNull();
    });
  });
});

describe('getBlogOgCover', () => {
  const code = { kind: 'code', lang: 'js', code: 'a;' } as const;

  beforeEach(() => {
    vi.mocked(getPublishedBlogs).mockResolvedValue([
      published(1, 'with-code'),
      published(2, 'with-image'),
      published(3, 'without-cover'),
    ]);
    mockMetadata(
      [],
      {},
      {},
      { 'with-code': code, 'with-image': { kind: 'image' } },
    );
    vi.mocked(readBlogCoverImage).mockResolvedValue('data:image/png;base64,');
  });

  describe('正常系', () => {
    it('コードの cover は、そのまま返す', async () => {
      await expect(getBlogOgCover('with-code')).resolves.toStrictEqual(code);
    });

    it('画像の cover は、画像を data URL にして返す', async () => {
      await expect(getBlogOgCover('with-image')).resolves.toStrictEqual({
        kind: 'image',
        src: 'data:image/png;base64,',
      });
    });

    it('cover の無い記事は null を返す', async () => {
      await expect(getBlogOgCover('without-cover')).resolves.toBeNull();
    });
  });
});

describe('getBlogContent', () => {
  describe('異常系', () => {
    it('一覧に無い記事は notFound() で 404 にする', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([]);

      await expect(getBlogContent('draft-blog')).rejects.toSatisfy(isNotFound);
    });
  });
});

describe('findBlogMarkdown', () => {
  describe('正常系', () => {
    it('一覧の記事は markdown を返す', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      mockMetadata();
      vi.mocked(getMarkdown).mockResolvedValue('# 題\n\n本文');

      await expect(findBlogMarkdown('blog-a')).resolves.toBe('# 題\n\n本文');
    });
  });

  describe('異常系', () => {
    it('一覧に無い記事は null を返し、本文を読まない', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([]);

      await expect(findBlogMarkdown('draft-blog')).resolves.toBeNull();
      expect(getMarkdown).not.toHaveBeenCalled();
    });
  });
});

const dots = {
  name: 'dots',
  html: '<ul></ul>',
  css: '',
  js: 'console.log(1);',
  tsx: '',
};

describe('getBlogDemoNames', () => {
  describe('正常系', () => {
    it('記事の動く例の名前を返す', async () => {
      vi.mocked(getBlogDemos).mockResolvedValue([
        dots,
        { ...dots, name: 'grid' },
      ]);

      await expect(getBlogDemoNames('blog-a')).resolves.toStrictEqual([
        'dots',
        'grid',
      ]);
    });
  });

  describe('エッジケース', () => {
    it('動く例の無い記事は空を返す', async () => {
      vi.mocked(getBlogDemos).mockResolvedValue([]);

      await expect(getBlogDemoNames('blog-a')).resolves.toStrictEqual([]);
    });
  });
});

const counter = {
  name: 'counter',
  html: '',
  css: '',
  js: '',
  tsx: 'export default function App() { return null; }',
};

describe('findBlogDemoDocument', () => {
  describe('正常系', () => {
    it.each([dots, counter])(
      '一覧の記事の、名前の合う例（$name）の文書を、例の js の URL を入れて返す',
      async (demo) => {
        vi.mocked(getPublishedBlogs).mockResolvedValue([
          published(1, 'blog-a'),
        ]);
        mockMetadata();
        vi.mocked(getBlogDemos).mockResolvedValue([demo]);

        await expect(findBlogDemoDocument('blog-a', demo.name)).resolves.toBe(
          `${demo.name}: /blog/blog-a/demos/${demo.name}/script.js`,
        );
      },
    );
  });

  describe('異常系', () => {
    it('一覧に無い記事は null を返し、例を読まない', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([]);

      await expect(
        findBlogDemoDocument('draft-blog', 'dots'),
      ).resolves.toBeNull();
      expect(getBlogDemos).not.toHaveBeenCalled();
    });

    it('記事に無い名前の例は null を返す', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      mockMetadata();
      vi.mocked(getBlogDemos).mockResolvedValue([dots]);

      await expect(
        findBlogDemoDocument('blog-a', 'missing'),
      ).resolves.toBeNull();
    });
  });

  describe('エッジケース', () => {
    it('js の無い例の文書には、js の URL を入れない', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      mockMetadata();
      vi.mocked(getBlogDemos).mockResolvedValue([{ ...dots, js: '' }]);

      await expect(findBlogDemoDocument('blog-a', 'dots')).resolves.toBe(
        'dots: undefined',
      );
    });
  });
});

describe('findBlogDemoScript', () => {
  describe('正常系', () => {
    it.each([
      { what: '例の js をそのまま', demo: dots, script: dots.js },
      {
        what: 'tsx の例は、ビルドが React ごと束ねた JS を',
        demo: counter,
        script: 'bundled(blog-a/counter)',
      },
    ])('$what返す', async ({ demo, script }) => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([published(1, 'blog-a')]);
      mockMetadata();
      vi.mocked(getBlogDemos).mockResolvedValue([demo]);

      await expect(findBlogDemoScript('blog-a', demo.name)).resolves.toBe(
        script,
      );
    });
  });

  describe('異常系', () => {
    it('一覧に無い記事は null を返し、例を読まない', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([]);

      await expect(
        findBlogDemoScript('draft-blog', 'dots'),
      ).resolves.toBeNull();
      expect(getBlogDemos).not.toHaveBeenCalled();
    });
  });
});

describe('getBlogsByTags', () => {
  describe('正常系', () => {
    it('タグを共有する記事を、題・説明・公開日つきで返す', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(3, 'no-tag', [REACT]),
        published(2, 'shared', [CSS]),
        published(1, 'current', [CSS]),
      ]);
      mockMetadata();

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
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(6, 'common', [CSS, BASELINE]),
        published(5, 'rare', [COLOR]),
        published(4, 'filler-a', [CSS, BASELINE]),
        published(3, 'filler-b', [CSS, BASELINE]),
        published(2, 'filler-c', [CSS, BASELINE]),
        published(1, 'current', [CSS, BASELINE, COLOR]),
      ]);
      mockMetadata();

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
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        ...Array.from({ length: 8 }, (_, index) =>
          published(10 - index, `blog-${(10 - index).toString()}`, [CSS]),
        ),
        published(1, 'current', [CSS, REACT]),
      ]);
      mockMetadata();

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
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        ...Array.from({ length: 7 }, (_, index) =>
          published(10 - index, `blog-${(10 - index).toString()}`, [CSS]),
        ),
        published(1, 'current', [CSS]),
      ]);
      mockMetadata(['blog-10']);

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
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(2, 'blog-b', [CSS]),
      ]);
      mockMetadata();

      await expect(getBlogsByTags('missing-blog')).resolves.toStrictEqual([]);
    });
  });
});

describe('getFeatureBlogMap', () => {
  describe('正常系', () => {
    it('MDX の featureIds から、機能ごとに記事の slug と題を引ける表を返す', async () => {
      vi.mocked(getPublishedBlogs).mockResolvedValue([
        published(2, 'blog-b'),
        published(1, 'blog-a'),
      ]);
      mockMetadata([], { 'blog-a': ['popover'], 'blog-b': ['anchor'] });

      await expect(getFeatureBlogMap()).resolves.toStrictEqual({
        anchor: { slug: 'blog-b', title: '題 blog-b' },
        popover: { slug: 'blog-a', title: '題 blog-a' },
      });
    });
  });
});
