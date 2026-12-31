import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import type { Frontmatter } from '@repo/blog/frontmatter';
import type * as BlogPath from '@repo/blog/path';
import { vi } from 'vitest';

const original = await vi.importActual<typeof BlogPath>('@repo/blog/path');

const articlesDir = await mkdtemp(join(tmpdir(), 'articles-'));

const inArticlesDir = (path: string): string =>
  path.replace(original.ARTICLES_DIR, articlesDir);

/**
 * 記事のフォルダを一時フォルダに替えた `@repo/blog/path`。
 * `vi.mock('@repo/blog/path', () => import('@/features/blog/testing/article-files'))` で差し替える
 */
export const blogPath = (slug: string): string =>
  inArticlesDir(original.blogPath(slug));

export const blogCoverImagePath = (slug: string): string =>
  inArticlesDir(original.blogCoverImagePath(slug));

type ArticleFile = Partial<
  Omit<Frontmatter, 'cover'> & {
    cover: { lang: string; code: string } | { image: 'cover.png' };
    body: string;
  }
>;

/** 記事の MDX を書く。省いた frontmatter は slug から決める */
export const writeArticle = async (
  slug: string,
  { body = '', ...frontmatter }: ArticleFile = {},
): Promise<void> => {
  const path = blogPath(slug);
  await mkdir(dirname(path), { recursive: true });
  // JSON は YAML としても読める
  const yaml = JSON.stringify({
    title: `題 ${slug}`,
    description: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    cover: { image: 'cover.png' },
    ...frontmatter,
  });
  await writeFile(path, `---\n${yaml}\n---\n\n${body}\n`);
};

export const writeCoverImage = async (
  slug: string,
  png: string,
): Promise<void> => {
  const path = blogCoverImagePath(slug);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, png);
};

export const removeArticles = async (): Promise<void> => {
  await rm(articlesDir, { recursive: true, force: true });
};
