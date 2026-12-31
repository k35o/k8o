import type { Tag } from '@repo/api/build-data';

export type TagSummary = {
  id: number;
  name: string;
  blogCount: number;
  talkCount: number;
};

type Content = { id: number };

export type TagContents<Blog extends Content, Talk extends Content> = {
  id: number;
  name: string;
  blogs: Blog[];
  talks: Talk[];
  relatedTags: Array<{ id: number; name: string }>;
};

const RELATED_TAG_LIMIT = 10;

const idsOf = (contents: readonly Content[]): ReadonlySet<number> =>
  new Set(contents.map(({ id }) => id));

const countShared = (
  ids: readonly number[],
  among: ReadonlySet<number>,
): number => ids.filter((id) => among.has(id)).length;

// タグの記事は DB の公開済みではなく、MDX のある公開済みの記事の一覧から引く。題は MDX にあり、
// MDX の無い記事はサイトに出ないので、DB だけで数えると中身の無いタグを sitemap と一覧に載せてしまう
export const summarizeTags = (
  tags: readonly Tag[],
  blogs: readonly Content[],
): TagSummary[] => {
  const blogIds = idsOf(blogs);
  return tags.map((tag) => ({
    id: tag.id,
    name: tag.name,
    blogCount: countShared(tag.blogIds, blogIds),
    talkCount: tag.talkIds.length,
  }));
};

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

export const collectTagContents = <Blog extends Content, Talk extends Content>({
  tag,
  tags,
  blogs,
  talks,
}: {
  tag: Tag;
  tags: readonly Tag[];
  blogs: readonly Blog[];
  talks: readonly Talk[];
}): TagContents<Blog, Talk> => {
  const tagBlogIds = new Set(tag.blogIds);
  const tagTalkIds = new Set(tag.talkIds);

  return {
    id: tag.id,
    name: tag.name,
    blogs: blogs.filter((blog) => tagBlogIds.has(blog.id)),
    talks: talks.filter((talk) => tagTalkIds.has(talk.id)),
    relatedTags: findRelatedTags(tag, tags, idsOf(blogs)),
  };
};
