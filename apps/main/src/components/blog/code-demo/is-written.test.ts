import { describe, expect, it } from 'vitest';

import { isWritten } from './is-written';

describe('isWritten', () => {
  describe('正常系', () => {
    it.each([
      [
        'css の url()',
        { css: 'a { background: url("https://a.example/b.png") }' },
      ],
      [
        'css の括弧だけの url()',
        { css: 'a { background: url(https://a.example/b.png) }' },
      ],
      ['css の @import', { css: "@import 'https://a.example/b.png';" }],
      ['html の属性', { html: '<img src="https://a.example/b.png">' }],
    ])('%s に書いてある', (_name, code) => {
      expect(
        isWritten('https://a.example/b.png', { html: '', css: '', ...code }),
      ).toBe(true);
    });

    it('どこにも書いていない', () => {
      expect(
        isWritten('https://a.example/b.png', { html: '<p>a</p>', css: 'p {}' }),
      ).toBe(false);
    });
  });

  describe('エッジケース', () => {
    it.each([
      ['https://a.example', 'https://a.example/'],
      ['https://A.example/絵.png', 'https://a.example/%E7%B5%B5.png'],
    ])('%s と書くと %s で届く', (written, what) => {
      expect(
        isWritten(what, { html: '', css: `a { background: url(${written}) }` }),
      ).toBe(true);
    });

    it('css に1字ずつ打った途中の URL は、書いてあることにしない', () => {
      expect(
        isWritten('https://a.example/b', {
          html: '',
          css: 'a { background: url("https://a.example/b.png") }',
        }),
      ).toBe(false);
    });

    it('html の入れ子のページは、origin だけが届いても書いてあることにする', () => {
      expect(
        isWritten('https://a.example', {
          html: '<iframe src="https://a.example/b"></iframe>',
          css: '',
        }),
      ).toBe(true);
    });

    it('data: の URL は種類だけが届くので、data- の属性と見分ける', () => {
      expect([
        isWritten('data', { html: '<p data-a="b">c</p>', css: '' }),
        isWritten('data', { html: '', css: 'a { background: url(data:,b) }' }),
      ]).toStrictEqual([false, true]);
    });
  });
});
