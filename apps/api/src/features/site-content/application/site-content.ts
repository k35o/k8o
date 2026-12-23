import {
  findBlogRows,
  findTagRows,
  findTalkRows,
} from '../infrastructure/site-content-repository.ts';
import { publishedDeckSlug } from './deck-publication.ts';

type TagRef = { id: number; name: string };

export type SiteBlog = {
  id: number;
  slug: string;
  tags: TagRef[];
};

export type Tag = {
  id: number;
  name: string;
  blogIds: number[];
  talkIds: number[];
};

export type Talk = {
  id: number;
  title: string;
  slug: string | null;
  eventUrl: string;
  eventName: string;
  eventDate: string;
  eventLocation: string | null;
  blog: { id: number; slug: string } | null;
  tags: TagRef[];
};

// 新しい順。題・説明・日付は main の MDX にあるので、DB にあるものだけを返す
const getBlogs = async (published: boolean): Promise<SiteBlog[]> =>
  (await findBlogRows({ published })).map((row) => ({
    id: row.id,
    slug: row.slug,
    tags: row.blogTag.map(({ tag }) => tag),
  }));

export const getPublishedBlogs = (): Promise<SiteBlog[]> => getBlogs(true);

export const getDraftBlogs = (): Promise<SiteBlog[]> => getBlogs(false);

export const getTags = async (): Promise<Tag[]> =>
  (await findTagRows()).map((row) => ({
    id: row.id,
    name: row.name,
    blogIds: row.blogTag
      .filter(({ blog }) => blog.published)
      .map(({ blog }) => blog.id),
    talkIds: row.talkTag.map(({ talkId }) => talkId),
  }));

// 開催日の新しい順。公開時刻より前のデッキの slug は返さない。ビルドがデッキを取り込まず、トークは k8o.me のデッキを持たないものとして出る。
// 解説の記事は公開済みのものだけを返す
export const getTalks = async (
  now: Temporal.Instant = Temporal.Now.instant(),
): Promise<Talk[]> =>
  (await findTalkRows()).map((row) => ({
    id: row.id,
    title: row.title,
    slug: publishedDeckSlug(row, now),
    eventUrl: row.eventUrl,
    eventName: row.eventName,
    eventDate: row.eventDate,
    eventLocation: row.eventLocation,
    blog:
      row.blog === null || !row.blog.published
        ? null
        : { id: row.blog.id, slug: row.blog.slug },
    tags: row.talkTag.map(({ tag }) => tag),
  }));
