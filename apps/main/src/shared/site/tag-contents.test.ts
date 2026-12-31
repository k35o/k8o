import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getBlogContents } from '@/features/blog/interface/queries';
import type { BlogSummary } from '@/features/blog/interface/queries';
import { getTag, getTags } from '@/features/tags/interface/queries';
import { getTalks } from '@/features/talks/interface/queries';

import { getTagContent, getTagSummaries } from './tag-contents';

type Talk = Awaited<ReturnType<typeof getTalks>>[number];

vi.mock('@/features/blog/interface/queries', () => ({
  getBlogContents: vi.fn(),
}));
vi.mock('@/features/tags/interface/queries', () => ({
  getTag: vi.fn(),
  getTags: vi.fn(),
}));
vi.mock('@/features/talks/interface/queries', () => ({
  getTalks: vi.fn(),
}));

const blog = (id: number, title: string): BlogSummary => ({
  id,
  slug: `blog-${id.toString()}`,
  tags: ['CSS'],
  title,
  description: null,
  createdAt: '2026-01-05',
  updatedAt: '2026-01-06',
  cover: { kind: 'image' },
});

const talk = (id: number, title: string): Talk => ({
  id,
  title,
  eventUrl: 'https://example.com/event',
  eventName: 'イベント',
  eventDate: '2026-01-01',
  eventLocation: null,
  blog: { id: 1, slug: 'blog-1' },
  tags: [],
  deckSlug: null,
  cover: null,
  slidesHref: 'https://example.com/slide.pdf',
});

beforeEach(() => {
  vi.mocked(getBlogContents).mockResolvedValue([
    blog(1, '記事1'),
    blog(2, '記事2'),
  ]);
  vi.mocked(getTalks).mockResolvedValue([
    talk(3, 'トーク3'),
    talk(4, 'トーク4'),
  ]);
});

describe('getTagSummaries', () => {
  describe('正常系', () => {
    it('タグごとに、MDXのある公開済みの記事の数とトークの数を返すべき', async () => {
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [1, 2], talkIds: [3] },
        { id: 2, name: 'React', blogIds: [2], talkIds: [] },
      ]);

      await expect(getTagSummaries()).resolves.toStrictEqual([
        { id: 1, name: 'CSS', blogCount: 2, talkCount: 1 },
        { id: 2, name: 'React', blogCount: 1, talkCount: 0 },
      ]);
    });
  });

  describe('エッジケース', () => {
    it('MDXの無い公開済みの記事は数えないべき', async () => {
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [1, 7], talkIds: [] },
        { id: 9, name: 'Draft', blogIds: [7], talkIds: [] },
      ]);

      await expect(getTagSummaries()).resolves.toStrictEqual([
        { id: 1, name: 'CSS', blogCount: 1, talkCount: 0 },
        { id: 9, name: 'Draft', blogCount: 0, talkCount: 0 },
      ]);
    });
  });
});

describe('getTagContent', () => {
  describe('正常系', () => {
    it('タグの記事とトークを、それぞれの一覧の並びのまま返すべき', async () => {
      vi.mocked(getTag).mockResolvedValue({
        id: 1,
        name: 'CSS',
        blogIds: [2, 1],
        talkIds: [4, 3],
      });
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [2, 1], talkIds: [4, 3] },
      ]);

      const tag = await getTagContent(1);

      expect(tag.blogs).toStrictEqual([blog(1, '記事1'), blog(2, '記事2')]);
      expect(tag.talks).toStrictEqual([talk(3, 'トーク3'), talk(4, 'トーク4')]);
    });

    it('一緒に付いているタグを、一緒に付いた回数の多い順に返すべき', async () => {
      vi.mocked(getTag).mockResolvedValue({
        id: 1,
        name: 'CSS',
        blogIds: [1, 2],
        talkIds: [3],
      });
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [1, 2], talkIds: [3] },
        { id: 2, name: 'HTML', blogIds: [1], talkIds: [] },
        { id: 3, name: 'color', blogIds: [1, 2], talkIds: [3] },
        { id: 4, name: 'React', blogIds: [], talkIds: [4] },
      ]);

      const tag = await getTagContent(1);

      expect(tag.relatedTags).toStrictEqual([
        { id: 3, name: 'color' },
        { id: 2, name: 'HTML' },
      ]);
    });

    it('一緒に付いた回数が同じなら、コンテンツの多いタグから並べるべき', async () => {
      vi.mocked(getTag).mockResolvedValue({
        id: 1,
        name: 'CSS',
        blogIds: [1],
        talkIds: [],
      });
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [1], talkIds: [] },
        { id: 2, name: 'color', blogIds: [1], talkIds: [] },
        { id: 3, name: 'HTML', blogIds: [1, 2], talkIds: [] },
      ]);

      const tag = await getTagContent(1);

      expect(tag.relatedTags).toStrictEqual([
        { id: 3, name: 'HTML' },
        { id: 2, name: 'color' },
      ]);
    });

    it('一緒に付いた回数もコンテンツの数も同じなら、名前の順に並べるべき', async () => {
      vi.mocked(getTag).mockResolvedValue({
        id: 1,
        name: 'CSS',
        blogIds: [1],
        talkIds: [],
      });
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [1], talkIds: [] },
        { id: 2, name: 'scroll', blogIds: [1], talkIds: [] },
        { id: 3, name: 'HTML', blogIds: [1], talkIds: [] },
      ]);

      const tag = await getTagContent(1);

      expect(tag.relatedTags).toStrictEqual([
        { id: 3, name: 'HTML' },
        { id: 2, name: 'scroll' },
      ]);
    });
  });

  describe('エッジケース', () => {
    it('MDXの無い公開済みの記事は外すべき', async () => {
      vi.mocked(getTag).mockResolvedValue({
        id: 9,
        name: 'Draft',
        blogIds: [7, 1],
        talkIds: [],
      });
      vi.mocked(getTags).mockResolvedValue([
        { id: 9, name: 'Draft', blogIds: [7, 1], talkIds: [] },
      ]);

      const tag = await getTagContent(9);

      expect(tag.blogs).toStrictEqual([blog(1, '記事1')]);
    });

    it('MDXの無い公開済みの記事でだけ一緒に付いたタグは、一緒に付いているタグに含めないべき', async () => {
      vi.mocked(getTag).mockResolvedValue({
        id: 1,
        name: 'CSS',
        blogIds: [1, 7],
        talkIds: [],
      });
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [1, 7], talkIds: [] },
        { id: 2, name: 'Draft', blogIds: [7], talkIds: [] },
      ]);

      const tag = await getTagContent(1);

      expect(tag.relatedTags).toStrictEqual([]);
    });

    it('一緒に付いているタグは10個までにするべき', async () => {
      const others = Array.from({ length: 11 }, (_, index) => ({
        id: index + 2,
        name: `tag${(index + 10).toString()}`,
        blogIds: [1],
        talkIds: [],
      }));
      vi.mocked(getTag).mockResolvedValue({
        id: 1,
        name: 'CSS',
        blogIds: [1],
        talkIds: [],
      });
      vi.mocked(getTags).mockResolvedValue([
        { id: 1, name: 'CSS', blogIds: [1], talkIds: [] },
        ...others,
      ]);

      const tag = await getTagContent(1);

      expect(tag.relatedTags.map((related) => related.name)).toStrictEqual([
        'tag10',
        'tag11',
        'tag12',
        'tag13',
        'tag14',
        'tag15',
        'tag16',
        'tag17',
        'tag18',
        'tag19',
      ]);
    });
  });
});
