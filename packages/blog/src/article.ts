import { readFile } from 'node:fs/promises';

import type { Root } from 'mdast';

import { mdxParser } from './mdx-tree.ts';
import { blogPath } from './path.ts';

export type Article = { source: string; tree: Root };

export const parseArticle = (source: string): Article => ({
  source,
  tree: mdxParser.parse(source),
});

export const readArticle = async (slug: string): Promise<Article> =>
  parseArticle(await readFile(blogPath(slug), 'utf-8'));
