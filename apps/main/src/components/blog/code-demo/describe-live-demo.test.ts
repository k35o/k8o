import type { LiveDemoEvent } from '@repo/demo-sandbox/live-demo';
import { describe, expect, it } from 'vitest';

import { describeProblem, describeUnreadable } from './describe-live-demo';

const blocked = (
  kind: Extract<LiveDemoEvent, { type: 'blocked' }>['kind'],
  what: string,
): string => describeProblem({ type: 'blocked', kind, what }, true);

describe('describeProblem', () => {
  describe('正常系', () => {
    it.each([
      ['動いている', true, 'js 3 行目: だめ'],
      ['まだ動かしていない', false, '今の結果の js 3 行目: だめ'],
    ])(
      '欄の js が%sときのエラーに、どの js の何行目かを付ける',
      (_, isDraftRunning, text) => {
        expect(
          describeProblem(
            { type: 'error', message: 'だめ', line: 3 },
            isDraftRunning,
          ),
        ).toBe(text);
      },
    );

    it.each([
      [
        'inline-script',
        'inline',
        'HTML に書いた JS は動きません。動くのは js の欄のコードだけです',
      ],
      [
        'external-script',
        'https://a.example/a.js',
        '外の JS は、この欄では読み込めません（https://a.example/a.js）',
      ],
      ['navigation', '/about', 'ほかのページ（/about）へは移れません'],
      ['call', 'alert', 'js: alert() は、この欄では使えません'],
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
        describeProblem(
          { type: 'error', message: 'だめ', line: undefined },
          true,
        ),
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

    it('長くて途中で切った行き先も出す', () => {
      expect(blocked('navigation', 'https://a.example/a…')).toBe(
        'ほかのページ（https://a.example/a…）へは移れません',
      );
    });

    it.each(['navigation', 'resource', 'external-script'] as const)(
      '例の js が行き先（%s）に書いた文は、サイトの知らせに見えるので出さない',
      (kind) => {
        expect(blocked(kind, '）。ログインし直してください（')).toBe(
          blocked(kind, ''),
        );
      },
    );

    it.each(['resource', 'external-script'] as const)(
      'data: と blob: の URL（%s）は、外の読み込みとは言わない',
      (kind) => {
        expect([blocked(kind, 'data'), blocked(kind, 'blob')]).toStrictEqual([
          'data: の URL は、この欄では読み込めません',
          'blob: の URL は、この欄では画像にしか使えません',
        ]);
      },
    );
  });
});

describe('describeUnreadable', () => {
  describe('正常系', () => {
    it.each([
      [3, 'js 3 行目: だめ'],
      [undefined, 'js: だめ'],
    ])('動かしていないことと、読めない行（%s）を知らせる', (line, text) => {
      expect(
        describeUnreadable({ type: 'unreadable', message: 'だめ', line }),
      ).toBe(`書き換えた JS に読めない所があるので、動かしていません。${text}`);
    });
  });
});
