import { readFileSync } from 'node:fs';

import type { Root } from 'mdast';

import { mdxParser } from './mdx-tree.ts';
import { blogPath } from './path.ts';

const trees = new Map<string, Root>();

/**
 * 記事の木。全記事を検査ごとにパースし直すと遅いので、一度読んだ木を使い回す。
 * 受け取った側は木を書き換えない
 */
export const articleTree = (slug: string): Root => {
  const known = trees.get(slug);
  if (known !== undefined) {
    return known;
  }
  const tree = mdxParser.parse(readFileSync(blogPath(slug), 'utf8'));
  trees.set(slug, tree);
  return tree;
};
