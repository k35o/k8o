import { readFile } from 'node:fs/promises';

import { findFrontmatter } from '@/shared/mdx/frontmatter';
import type { Frontmatter } from '@/shared/mdx/frontmatter';

import { blogPath } from './path';
import { getTocTree } from './toc-tree';
import type { HeadingTree } from './toc-tree';

// DBのslugに対応するMDXが無いことがある（共有ローカルDBに他worktreeの
// 執筆中記事のslugが混ざる、公開のマイグレーションが記事を含むデプロイより先に本番のDBに入る等）。
// その記事を無いもの（一覧から外し、詳細・OG・.md は404）として扱えるよう、ファイル欠損はエラーにせずnullで返す。
export const findBlogMetadata = async (
  slug: string,
): Promise<Frontmatter | null> => {
  const metadata = await findFrontmatter(blogPath(slug));
  if (metadata === null) {
    console.warn(
      `ブログ "${slug}" のMDXファイルが存在しないため、記事が無いものとして扱います`,
    );
  }
  return metadata;
};

export const getBlogToc = async (slug: string): Promise<HeadingTree> =>
  getTocTree(await readFile(blogPath(slug), 'utf-8'));
