import { describe, expect, it } from 'vitest';

import { parseArticle } from './article.ts';
import { findOgCode } from './og-code.ts';

describe('findOgCode', () => {
  describe('正常系', () => {
    it('[!og] の付いたコードブロックを、注釈の行を除いて返す', () => {
      const content = [
        '```js',
        'const a = 1;',
        '```',
        '',
        '```css',
        '/* [!og] */',
        '.anchor {',
        '  /* [!hl] */',
        '  anchor-name: --anchor;',
        '}',
        '```',
      ].join('\n');

      expect(findOgCode(parseArticle(content).tree)).toStrictEqual({
        lang: 'css',
        code: ['.anchor {', '  anchor-name: --anchor;', '}'].join('\n'),
      });
    });

    it('畳む範囲の行は、記事で初めから見えないので載せない', () => {
      const content = [
        '```css',
        '/* [!og] */',
        '.anchor {',
        '  anchor-name: --anchor;',
        '}',
        '/* [!fold] */',
        '',
        '.anchor {',
        '  padding: 0.5rem;',
        '}',
        '/* [!fold-end] */',
        '```',
      ].join('\n');

      expect(findOgCode(parseArticle(content).tree)).toStrictEqual({
        lang: 'css',
        code: ['.anchor {', '  anchor-name: --anchor;', '}'].join('\n'),
      });
    });
  });

  describe('エッジケース', () => {
    it('[!og] の付いたコードブロックが無ければ null を返す', () => {
      const content = ['```css', '.anchor {}', '```'].join('\n');

      expect(findOgCode(parseArticle(content).tree)).toBeNull();
    });
  });
});
