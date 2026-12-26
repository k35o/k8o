import type { LiveDemoEvent } from '@repo/demo-sandbox/live-demo';
import { describe, expect, it } from 'vitest';

import { describeProblem } from './describe-live-demo';

const blocked = (
  kind: Extract<LiveDemoEvent, { type: 'blocked' }>['kind'],
  what: string,
): string => describeProblem({ type: 'blocked', kind, what });

describe('describeProblem', () => {
  describe('正常系', () => {
    it('例のエラーに、js の印と行を付ける', () => {
      expect(
        describeProblem({ type: 'error', message: 'TypeError: だめ', line: 3 }),
      ).toBe('js 3 行目: TypeError: だめ');
    });

    it.each([
      ['inline-script', 'inline', 'HTML に書いた JS は動きません'],
      [
        'external-script',
        'https://a.example/a.js',
        '外の JS は、この欄では読み込めません（https://a.example/a.js）',
      ],
      ['navigation', '/about', 'ほかのページ（/about）へは移れません'],
      ['call', 'alert', 'alert() は、この欄では使えません'],
      ['form', '/send', 'フォームの送信は、この欄ではできません'],
      [
        'resource',
        'https://a.example/a.png',
        '外との通信や読み込みは、この欄ではできません（https://a.example/a.png）',
      ],
    ] as const)('止めた %s（%s）を「%s」と知らせる', (kind, what, text) => {
      expect(blocked(kind, what)).toBe(text);
    });
  });

  describe('エッジケース', () => {
    it('行の分からないエラーにも、js の印を付ける', () => {
      expect(
        describeProblem({ type: 'error', message: 'だめ', line: undefined }),
      ).toBe('js: だめ');
    });

    it('行き先の分からない移動と読み込みには、括弧を付けない', () => {
      expect([
        blocked('navigation', ''),
        blocked('resource', ''),
      ]).toStrictEqual([
        'ほかのページへは移れません',
        '外との通信や読み込みは、この欄ではできません',
      ]);
    });

    it('data: の URL は、外の読み込みとは言わない', () => {
      expect(blocked('resource', 'data')).toBe(
        'data: の URL は、この欄では読み込めません',
      );
    });
  });
});
