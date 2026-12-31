import { href, notFound } from '@k8ordo/framework';

import {
  getBlogs as _getBlogs,
  selectRelatedBlogs,
} from '@/features/blog/application/blogs';
import { readBlogCoverImage } from '@/features/blog/application/cover-image';
import { buildDemoDocument } from '@/features/blog/application/demo-document';
import { getBlogDemos } from '@/features/blog/application/demos';
import type { BlogDemo } from '@/features/blog/application/demos';
import { buildFeatureBlogMap } from '@/features/blog/application/feature-blog-map';
import type { BlogLink } from '@/features/blog/application/feature-blog-map';
import { getMarkdown } from '@/features/blog/application/markdown';
import { estimateReadingTimeMinutes } from '@/features/blog/application/reading-time';
import { memoizeInBuild } from '@/shared/cache/memoize-in-build';

type Blog = Awaited<ReturnType<typeof _getBlogs>>[number];

export type BlogSummary = Pick<
  Blog,
  'id' | 'slug' | 'title' | 'description' | 'createdAt' | 'updatedAt' | 'cover'
> & { tags: string[] };

export type BlogDetail = Pick<
  Blog,
  | 'id'
  | 'slug'
  | 'tags'
  | 'slidesHref'
  | 'title'
  | 'description'
  | 'createdAt'
  | 'updatedAt'
>;

export type RelatedBlog = Pick<
  Blog,
  'id' | 'slug' | 'title' | 'description' | 'createdAt'
>;

// 一覧・詳細・関連記事・paths はどれもこの 1 つの一覧から引く。公開していない記事と MDX の無い記事は見つからない
const getBlogs = memoizeInBuild(_getBlogs);

export const getBlogReadingTime = memoizeInBuild(
  async (slug: string): Promise<number> =>
    estimateReadingTimeMinutes(await getMarkdown(slug, { folded: 'omit' })),
);

export const getBlogContents = memoizeInBuild(
  async (): Promise<BlogSummary[]> =>
    (await getBlogs()).map((blog) => ({
      id: blog.id,
      slug: blog.slug,
      tags: blog.tags.map((tag) => tag.name),
      title: blog.title,
      description: blog.description,
      createdAt: blog.createdAt,
      updatedAt: blog.updatedAt,
      cover: blog.cover,
    })),
);

export const findBlogContent = async (
  slug: string,
): Promise<BlogDetail | null> => {
  const blog = (await getBlogs()).find((content) => content.slug === slug);
  if (blog === undefined) {
    return null;
  }
  return {
    id: blog.id,
    slug: blog.slug,
    tags: blog.tags,
    slidesHref: blog.slidesHref,
    title: blog.title,
    description: blog.description,
    createdAt: blog.createdAt,
    updatedAt: blog.updatedAt,
  };
};

export const getBlogContent = async (slug: string): Promise<BlogDetail> => {
  const blog = await findBlogContent(slug);
  if (blog === null) {
    notFound();
  }
  return blog;
};

export type BlogOg = {
  title: string;
  cover:
    | Extract<Blog['cover'], { kind: 'code' }>
    | { kind: 'image'; src: string };
};

// OG に描く題と cover。画像は data URL で返す
export const findBlogOg = async (slug: string): Promise<BlogOg | null> => {
  const blog = (await getBlogs()).find((content) => content.slug === slug);
  if (blog === undefined) {
    return null;
  }
  const { title, cover } = blog;
  return {
    title,
    cover:
      cover.kind === 'image'
        ? { kind: 'image', src: await readBlogCoverImage(slug) }
        : cover,
  };
};

export const findBlogMarkdown = async (slug: string): Promise<string | null> =>
  (await findBlogContent(slug)) === null ? null : getMarkdown(slug);

// 記事の動く例の名前。/blog/:slug/demos/:demo の下の paths.ts が例の URL を作る
export const getBlogDemoNames = async (slug: string): Promise<string[]> =>
  (await getBlogDemos(slug)).map(({ name }) => name);

const demoScriptOf = async (slug: string, demo: BlogDemo): Promise<string> => {
  if (demo.tsx === '') {
    return demo.js;
  }
  // virtual:blog-demo-scripts は vite.config のプラグインだけが作り、テストと Storybook には無いので、
  // tsx の例を描くときにだけ読む
  const { getBundledDemoScript } =
    await import('@/features/blog/application/demo-scripts');
  return getBundledDemoScript(slug, demo.name);
};

// 下書きの記事と、記事に無い名前の例は null
const findBlogDemo = async (
  slug: string,
  name: string,
): Promise<BlogDemo | null> => {
  if ((await findBlogContent(slug)) === null) {
    return null;
  }
  return (await getBlogDemos(slug)).find((demo) => demo.name === name) ?? null;
};

// 記事の動く例の文書。例の js は、文書が findBlogDemoScript の URL から読む
export const findBlogDemoDocument = async (
  slug: string,
  name: string,
): Promise<string | null> => {
  const demo = await findBlogDemo(slug, name);
  if (demo === null) {
    return null;
  }
  const hasScript = demo.js !== '' || demo.tsx !== '';
  return buildDemoDocument({
    name: demo.name,
    html: demo.html,
    css: demo.css,
    scriptPath: hasScript
      ? href('/blog/:slug/demos/:demo/script.js', { slug, demo: name })
      : undefined,
  });
};

// 記事の動く例の js。js の無い例は空
export const findBlogDemoScript = async (
  slug: string,
  name: string,
): Promise<string | null> => {
  const demo = await findBlogDemo(slug, name);
  return demo === null ? null : demoScriptOf(slug, demo);
};

export const getBlogsByTags = async (slug: string): Promise<RelatedBlog[]> =>
  selectRelatedBlogs(await getBlogs(), slug).map((blog) => ({
    id: blog.id,
    slug: blog.slug,
    title: blog.title,
    description: blog.description,
    createdAt: blog.createdAt,
  }));

export const getFeatureBlogMap = async (): Promise<Record<string, BlogLink>> =>
  buildFeatureBlogMap(await getBlogs());

export const getBlogFeatureIds = async (): Promise<string[]> =>
  (await getBlogs()).flatMap((blog) => blog.featureIds);

export { getBlogToc } from '@/features/blog/application/blog';
export type { BlogLink } from '@/features/blog/application/feature-blog-map';
export type { HeadingTree } from '@/features/blog/application/toc-tree';
