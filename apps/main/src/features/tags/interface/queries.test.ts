import { isNotFound } from '@k8ordo/framework';
import { getTags } from '@repo/api/build-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getBlogContents } from '@/features/blog/interface/queries';
import type { BlogSummary } from '@/features/blog/interface/queries';
import { getTalks } from '@/features/talks/interface/queries';

import { getTagContent, getTagSummaries } from './queries';

type Talk = Awaited<ReturnType<typeof getTalks>>[number];

vi.mock('@repo/api/build-data', () => ({ getTags: vi.fn() }));
vi.mock('@/features/blog/interface/queries', () => ({
  getBlogContents: vi.fn(),
}));
vi.mock('@/features/talks/interface/queries', () => ({ getTalks: vi.fn() }));

const BLOG: BlogSummary = {
  id: 3,
  slug: 'blog-3',
  tags: ['CSS'],
  title: '記事3',
  description: null,
  createdAt: '2026-01-05',
  updatedAt: '2026-01-06',
  cover: { kind: 'image' },
};

const TALK: Talk = {
  id: 4,
  title: 'トーク4',
  eventUrl: 'https://example.com/event',
  eventName: 'イベント',
  eventDate: '2026-01-01',
  eventLocation: null,
  blog: null,
  tags: [],
  deckSlug: null,
  cover: null,
  slidesHref: null,
};

beforeEach(() => {
  vi.mocked(getTags).mockResolvedValue([
    { id: 1, name: 'CSS', blogIds: [3], talkIds: [] },
    { id: 2, name: 'React', blogIds: [3], talkIds: [4] },
  ]);
  vi.mocked(getBlogContents).mockResolvedValue([BLOG]);
  vi.mocked(getTalks).mockResolvedValue([TALK]);
});

describe('getTagSummaries', () => {
  describe('正常系', () => {
    it('すべてのタグに、記事とトークの数を付けて返す', async () => {
      await expect(getTagSummaries()).resolves.toStrictEqual([
        { id: 1, name: 'CSS', blogCount: 1, talkCount: 0 },
        { id: 2, name: 'React', blogCount: 1, talkCount: 1 },
      ]);
    });
  });
});

describe('getTagContent', () => {
  describe('正常系', () => {
    it('id のタグの記事とトークと、一緒に付いているタグを返す', async () => {
      await expect(getTagContent(2)).resolves.toStrictEqual({
        id: 2,
        name: 'React',
        blogs: [BLOG],
        talks: [TALK],
        relatedTags: [{ id: 1, name: 'CSS' }],
      });
    });
  });

  describe('異常系', () => {
    it('一覧に無い id は notFound() で 404 にする（paths に挙げた id ならビルドが止まる）', async () => {
      await expect(getTagContent(999)).rejects.toSatisfy(isNotFound);
    });
  });
});
