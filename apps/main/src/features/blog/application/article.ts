import { readArticle as readArticleFile } from '@repo/blog/article';
import { readDemos } from '@repo/blog/demos';
import type { BlogDemo } from '@repo/blog/demos';
import { mdxToMarkdown } from '@repo/blog/markdown';
import type { MarkdownOptions } from '@repo/blog/markdown';
import { findOgCode } from '@repo/blog/og-code';
import type { BlogOgCode } from '@repo/blog/og-code';
import { getTocTree } from '@repo/blog/toc-tree';
import type { HeadingTree } from '@repo/blog/toc-tree';

import { memoizeInBuild } from '@/shared/cache/memoize-in-build';
import { SITE_URL } from '@/shared/site/site-url';

// 目次・OG・Markdown・動く例は、どれも同じ記事の木を読む。ビルドでは 1 つの木を使い回すので、書き換えない
const readArticle = memoizeInBuild(readArticleFile);

export const getBlogToc = async (slug: string): Promise<HeadingTree> =>
  getTocTree((await readArticle(slug)).tree);

export const getBlogOgCode = async (slug: string): Promise<BlogOgCode | null> =>
  findOgCode((await readArticle(slug)).tree);

export const getBlogDemos = async (slug: string): Promise<BlogDemo[]> =>
  readDemos((await readArticle(slug)).tree);

export const getMarkdown = async (
  slug: string,
  options: Omit<MarkdownOptions, 'siteUrl'> = {},
): Promise<string> =>
  mdxToMarkdown(await readArticle(slug), { ...options, siteUrl: SITE_URL });
