import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  blogCoverImagePath,
  blogPath,
  isArticleFile,
  listArticleSlugs,
} from './path.ts';

const ARTICLES = join(import.meta.dirname, 'articles');

describe('blogPath', () => {
  describe('正常系', () => {
    it('slugからブログ記事のMDXファイルパスを生成する', () => {
      const result = blogPath('test-slug');

      expect(result).toBe(join(ARTICLES, 'test-slug/article.mdx'));
    });

    it('英小文字・数字・ハイフンのみのslugを受け付ける', () => {
      const result = blogPath('feature-123');

      expect(result).toBe(join(ARTICLES, 'feature-123/article.mdx'));
    });
  });

  describe('異常系', () => {
    it.each([
      ['パストラバーサル', '../../etc/passwd'],
      ['スラッシュ', 'a/b'],
      ['バックスラッシュ', 'a\\b'],
      ['ドット', '..'],
      ['英大文字', 'Test-Slug'],
      ['空文字', ''],
      ['ヌル文字', 'slug\0'],
    ])('%s を含むslugは例外を投げる', (_name, slug) => {
      expect(() => blogPath(slug)).toThrow(`Invalid slug: ${slug}`);
    });
  });
});

describe('blogCoverImagePath', () => {
  describe('正常系', () => {
    it('slugから cover の画像のファイルパスを生成する', () => {
      expect(blogCoverImagePath('test-slug')).toBe(
        join(ARTICLES, 'test-slug/_images/cover.png'),
      );
    });
  });
});

describe('listArticleSlugs', () => {
  describe('正常系', () => {
    it('article.mdx のあるディレクトリの名前を返す', () => {
      expect(listArticleSlugs()).toContain('abs-sign');
    });
  });
});

describe('isArticleFile', () => {
  describe('正常系', () => {
    it('記事の MDX を見分ける', () => {
      expect(isArticleFile(blogPath('abs-sign'))).toBe(true);
    });
  });

  describe('異常系', () => {
    it.each([
      [
        '記事の部品',
        join(ARTICLES, 'abs-sign/_components/change-examples.tsx'),
      ],
      ['記事の外の MDX', '/tmp/abs-sign/article.mdx'],
    ])('%s は記事の MDX とみなさない', (_name, file) => {
      expect(isArticleFile(file)).toBe(false);
    });
  });
});
