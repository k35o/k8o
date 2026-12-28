import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vitest';

import { readLines } from './lines.ts';

const read = (html: string): ReturnType<typeof readLines> =>
  readLines(parseHTML(`<div>${html}</div>`).document.documentElement);

describe('readLines', () => {
  describe('正常系', () => {
    it.each([
      [
        '書き出した HTML',
        'color:#383A42;--shiki-dark:#A9B2C3;font-style:italic',
      ],
      [
        'サイトの中の遷移で React が描いた要素',
        'color: #383A42; --shiki-dark: #A9B2C3; font-style: italic;',
      ],
    ])('%sから、2つの配色の色だけを読む', (_title, style) => {
      expect(
        read(`<span class="line mark"><span style="${style}">a</span></span>`),
      ).toStrictEqual([
        {
          text: 'a',
          className: 'line mark',
          tokens: [
            {
              content: 'a',
              style: { color: '#383A42', '--shiki-dark': '#A9B2C3' },
            },
          ],
        },
      ]);
    });

    it('注釈のコールアウトの行は数えない', () => {
      expect(
        read(
          '<span class="line">a</span><span class="line code-annotate-callout-line">注</span>',
        ),
      ).toMatchObject([{ text: 'a' }]);
    });

    it('字下げと空の行を、そのまま残す', () => {
      expect(
        read(
          '<span class="line"><span>  a</span></span><span class="line"></span>',
        ),
      ).toMatchObject([
        { text: '  a', tokens: [{ content: '  a' }] },
        { text: '', tokens: [] },
      ]);
    });
  });
});
