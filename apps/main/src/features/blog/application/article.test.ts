import { parseArticle, readArticle } from '@repo/blog/article';
import { describe, expect, it, vi } from 'vitest';

import {
  getBlogDemos,
  getBlogOgCode,
  getBlogToc,
  getMarkdown,
} from './article';

vi.mock(import('@repo/blog/article'), async (importOriginal) => ({
  ...(await importOriginal()),
  readArticle: vi.fn(),
}));

const mockArticle = (...lines: string[]): void => {
  vi.mocked(readArticle).mockResolvedValue(parseArticle(lines.join('\n')));
};

describe('getBlogToc', () => {
  describe('正常系', () => {
    it('slug の記事を読み、見出しの木を返す', async () => {
      mockArticle('## 導入', '', '### 使い方');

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
      expect(readArticle).toHaveBeenCalledWith('toc');
    });
  });
});

describe('getBlogOgCode', () => {
  describe('正常系', () => {
    it('slug の記事を読み、OG に載せるコードを返す', async () => {
      mockArticle('```js', '// [!og]', 'console.log(1);', '```');

      await expect(getBlogOgCode('og')).resolves.toStrictEqual({
        lang: 'js',
        code: 'console.log(1);',
      });
    });
  });
});

describe('getBlogDemos', () => {
  describe('正常系', () => {
    it('slug の記事を読み、動く例を返す', async () => {
      mockArticle('```html demo="dots"', '<ul></ul>', '```');

      await expect(getBlogDemos('demos')).resolves.toStrictEqual([
        { name: 'dots', html: '<ul></ul>', css: '', js: '', tsx: '' },
      ]);
    });
  });
});

describe('getMarkdown', () => {
  describe('正常系', () => {
    it('サイトの中へのリンクカードを、k8o.me の URL にして返す', async () => {
      mockArticle('<LinkCard href="/blog/other" />');

      await expect(getMarkdown('markdown')).resolves.toBe(
        '<https://k8o.me/blog/other>\n',
      );
    });
  });
});
