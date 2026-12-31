import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  removeArticles,
  writeArticle,
} from '@/features/blog/testing/article-files';

import { getBlogDemos, getBlogToc, getMarkdown } from './article';

vi.mock(
  '@repo/blog/path',
  () => import('@/features/blog/testing/article-files'),
);

afterEach(removeArticles);

describe('getBlogToc', () => {
  describe('正常系', () => {
    it('slug の記事を読み、見出しの木を返す', async () => {
      await writeArticle('toc', { body: '## 導入\n\n### 使い方' });

      await expect(getBlogToc('toc')).resolves.toStrictEqual({
        depth: 0,
        children: [
          {
            depth: 1,
            text: '導入',
            children: [{ depth: 2, text: '使い方', children: [] }],
          },
        ],
      });
    });
  });
});

describe('getBlogDemos', () => {
  describe('正常系', () => {
    it('slug の記事を読み、動く例を返す', async () => {
      await writeArticle('demos', {
        body: '```html demo="dots"\n<ul></ul>\n```',
      });

      await expect(getBlogDemos('demos')).resolves.toStrictEqual([
        { name: 'dots', html: '<ul></ul>', css: '', js: '', tsx: '' },
      ]);
    });
  });
});

describe('getMarkdown', () => {
  describe('正常系', () => {
    it('サイトの中へのリンクカードを、k8o.me の URL にして返す', async () => {
      await writeArticle('markdown', {
        body: '<LinkCard href="/blog/other" />',
      });

      await expect(getMarkdown('markdown')).resolves.toBe(
        '<https://k8o.me/blog/other>\n',
      );
    });
  });
});
