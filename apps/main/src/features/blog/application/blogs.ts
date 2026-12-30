import { getDraftBlogs, getPublishedBlogs } from '@repo/api/build-data';
import type { SiteBlog } from '@repo/api/build-data';

import { getTalks } from '@/features/talks/interface/queries';
import type { Cover } from '@/shared/mdx/frontmatter';

import { findBlogMetadata } from './blog';

type TagRef = { id: number; name: string };

export type Blog = {
  id: number;
  slug: string;
  tags: TagRef[];
  slidesHref: string | null;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  featureIds: string[];
  cover: Cover | null;
};

const getSiteBlogs = async (): Promise<SiteBlog[]> =>
  import.meta.env.DEV
    ? [...(await getPublishedBlogs()), ...(await getDraftBlogs())]
    : getPublishedBlogs();

// 公開済み（dev では下書きも）で MDX のある記事を、MDX の日付の新しい順に返す。題・説明・日付は MDX から、
// スライドのリンク先は記事を解説に持つトークから足す
export const getBlogs = async (): Promise<Blog[]> => {
  const talks = await getTalks();
  const blogs = await Promise.all(
    (await getSiteBlogs()).map(async (blog) => {
      const metadata = await findBlogMetadata(blog.slug);
      if (metadata === null) {
        return null;
      }
      return {
        id: blog.id,
        slug: blog.slug,
        tags: blog.tags,
        slidesHref:
          talks.find(
            (talk) => talk.blog?.id === blog.id && talk.slidesHref !== null,
          )?.slidesHref ?? null,
        title: metadata.title,
        description: metadata.description,
        createdAt: metadata.createdAt,
        updatedAt: metadata.updatedAt,
        featureIds: metadata.featureIds ?? [],
        cover: metadata.cover,
      };
    }),
  );
  return blogs
    .filter((blog) => blog !== null)
    .toSorted(
      (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
    );
};

const RELATED_BLOGS_LIMIT = 6;

// タグを共有する記事を、共有するタグの重みの合計が大きい順に返す。同じなら一覧の並びのまま。
// CSS や Baseline のように多くの記事に付くタグを 1 つと数えると、どの記事にも同じ新しい記事が並ぶので、
// 付いている記事が少ないタグほど重くする（log(記事の数 / そのタグの付いた記事の数)）
export const selectRelatedBlogs = (
  blogs: readonly Blog[],
  slug: string,
): Blog[] => {
  const current = blogs.find((blog) => blog.slug === slug);
  if (current === undefined) {
    return [];
  }
  const tagIds = new Set(current.tags.map((tag) => tag.id));
  const taggedCounts = new Map<number, number>();
  for (const blog of blogs) {
    for (const tag of blog.tags) {
      taggedCounts.set(tag.id, (taggedCounts.get(tag.id) ?? 0) + 1);
    }
  }
  const sharedTags = (blog: Blog): TagRef[] =>
    blog.tags.filter((tag) => tagIds.has(tag.id));
  const relatedness = (blog: Blog): number =>
    sharedTags(blog).reduce(
      (sum, tag) =>
        sum + Math.log(blogs.length / (taggedCounts.get(tag.id) ?? 1)),
      0,
    );
  return blogs
    .filter((blog) => blog.slug !== slug && sharedTags(blog).length > 0)
    .toSorted((a, b) => relatedness(b) - relatedness(a))
    .slice(0, RELATED_BLOGS_LIMIT);
};
