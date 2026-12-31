import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';

// main のビルドはこのファイルを束ねた先で動かし、import.meta.url が元の場所を指さないので、パッケージの名前から引く
const PACKAGE_DIR = dirname(
  createRequire(import.meta.url).resolve('@repo/blog/package.json'),
);

export const ARTICLES_DIR: string = join(PACKAGE_DIR, 'src/articles');

// パストラバーサル対策: slug をファイルパスに渡す前に厳格に検証する。
// %2F デコードで `../` 脱出を許さないよう、英小文字・数字・ハイフンのみ許可。
const SLUG_RE = /^[a-z0-9-]+$/u;

export const blogPath = (slug: string): string => {
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Invalid slug: ${slug}`);
  }
  return join(ARTICLES_DIR, slug, 'article.mdx');
};

export const blogCoverImagePath = (slug: string): string =>
  join(dirname(blogPath(slug)), '_images/cover.png');

export const listArticleSlugs = (): string[] =>
  readdirSync(ARTICLES_DIR).filter((name) =>
    existsSync(join(ARTICLES_DIR, name, 'article.mdx')),
  );

export const isArticleFile = (file: string): boolean =>
  file.startsWith(`${ARTICLES_DIR}/`) && basename(file) === 'article.mdx';
