import { getBlogContents } from '@/features/blog/interface/queries';
import type { BlogSummary } from '@/features/blog/interface/queries';
import { getTag, getTags } from '@/features/tags/interface/queries';
import { getTalks } from '@/features/talks/interface/queries';

type Tag = Awaited<ReturnType<typeof getTags>>[number];
type Talk = Awaited<ReturnType<typeof getTalks>>[number];

const RELATED_TAG_LIMIT = 10;

// タグの記事は DB の公開済みではなく、MDX のある公開済みの記事の一覧から引く。題は MDX にあり、
// MDX の無い記事はサイトに出ないので、DB だけで数えると中身の無いタグを sitemap と一覧に載せてしまう
const findBlogIds = async (): Promise<ReadonlySet<number>> =>
  new Set((await getBlogContents()).map((blog) => blog.id));

const countShared = (
  ids: readonly number[],
  among: ReadonlySet<number>,
): number => ids.filter((id) => among.has(id)).length;

export async function getTagSummaries(): Promise<
  Array<{
    id: number;
    name: string;
    blogCount: number;
    talkCount: number;
  }>
> {
  const [tags, blogIds] = await Promise.all([getTags(), findBlogIds()]);

  return tags.map((tag) => ({
    id: tag.id,
    name: tag.name,
    blogCount: countShared(tag.blogIds, blogIds),
    talkCount: tag.talkIds.length,
  }));
}

const findRelatedTags = (
  tag: Tag,
  tags: readonly Tag[],
  blogIds: ReadonlySet<number>,
): Array<{ id: number; name: string }> => {
  const tagBlogIds = new Set(tag.blogIds.filter((id) => blogIds.has(id)));
  const tagTalkIds = new Set(tag.talkIds);

  return tags
    .filter((other) => other.id !== tag.id)
    .map((other) => ({
      id: other.id,
      name: other.name,
      shared:
        countShared(other.blogIds, tagBlogIds) +
        countShared(other.talkIds, tagTalkIds),
      total: countShared(other.blogIds, blogIds) + other.talkIds.length,
    }))
    .filter((other) => other.shared > 0)
    .toSorted(
      (a, b) =>
        b.shared - a.shared ||
        b.total - a.total ||
        a.name.localeCompare(b.name, 'ja', { sensitivity: 'base' }),
    )
    .slice(0, RELATED_TAG_LIMIT)
    .map((other) => ({ id: other.id, name: other.name }));
};

export async function getTagContent(id: number): Promise<{
  id: number;
  name: string;
  blogs: BlogSummary[];
  talks: Talk[];
  relatedTags: Array<{ id: number; name: string }>;
}> {
  const [tag, tags, blogs, talks] = await Promise.all([
    getTag(id),
    getTags(),
    getBlogContents(),
    getTalks(),
  ]);
  const blogIds = new Set(blogs.map((blog) => blog.id));
  const tagBlogIds = new Set(tag.blogIds);
  const tagTalkIds = new Set(tag.talkIds);

  return {
    id: tag.id,
    name: tag.name,
    blogs: blogs.filter((blog) => tagBlogIds.has(blog.id)),
    talks: talks.filter((talk) => tagTalkIds.has(talk.id)),
    relatedTags: findRelatedTags(tag, tags, blogIds),
  };
}
