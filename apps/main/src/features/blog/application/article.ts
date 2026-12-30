import { readFile } from 'node:fs/promises';

import type { Root } from 'mdast';

import { memoizeInBuild } from '../../../shared/cache/memoize-in-build.ts';
import { mdxParser } from '../../../shared/mdx/mdx-tree.ts';
import { blogPath } from './path.ts';

export type Article = { source: string; tree: Root };

export const parseArticle = (source: string): Article => ({
  source,
  tree: mdxParser.parse(source),
});

// 目次・OG・Markdown・動く例は、どれも同じ記事の木を読む。ビルドでは 1 つの木を使い回すので、書き換えない
export const readArticle = memoizeInBuild(
  async (slug: string): Promise<Article> =>
    parseArticle(await readFile(blogPath(slug), 'utf-8')),
);
