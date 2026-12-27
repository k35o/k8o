import { describe, expect, it } from 'vitest';

import { toLiveDemoEvent } from './live-demo-event.ts';
import type { LiveDemoEvent } from './live-demo-event.ts';
import { MESSAGE } from './messages.ts';

const run = { scriptLine: 10 };
const error = (
  message: string,
  line: number | undefined,
): LiveDemoEvent | undefined =>
  toLiveDemoEvent({ type: MESSAGE.error, message, line }, run);
const blocked = (by: string, what: string): LiveDemoEvent | undefined =>
  toLiveDemoEvent({ type: MESSAGE.blocked, by, what }, run);

describe('toLiveDemoEvent', () => {
  describe('正常系', () => {
    it('エラーの行を、文書の行から js の中の行に直す', () => {
      expect(error('だめ', 12)).toStrictEqual({
        type: 'error',
        message: 'だめ',
        line: 2,
      });
    });

    it.each([
      ['script-src-elem', 'inline', 'inline-script'],
      ['script-src-attr', 'inline', 'inline-script'],
      ['script-src-elem', 'https://a.example/a.js', 'external-script'],
      ['navigation', '/about', 'navigation'],
      ['navigation', ' JavaScript:void(0)', 'inline-script'],
      ['call', 'alert', 'call'],
      ['form-action', '/send', 'form'],
      ['img-src', 'https://a.example/a.png', 'resource'],
      ['style-src-elem', 'https://a.example/a.css', 'resource'],
    ])('%s（%s）を止めた知らせは %s になる', (by, what, kind) => {
      expect(blocked(by, what)).toStrictEqual({ type: 'blocked', kind, what });
    });
  });

  describe('異常系', () => {
    it.each([undefined, 3, 10])(
      'js の行ではないエラー（%s）には、行を付けない',
      (line) => {
        expect(error('だめ', line)).toStrictEqual({
          type: 'error',
          message: 'だめ',
          line: undefined,
        });
      },
    );
  });

  describe('エッジケース', () => {
    it('準備ができた合図・高さ・ResizeObserver の繰り越しは、見せる知らせにしない', () => {
      expect([
        toLiveDemoEvent({ type: MESSAGE.ready }, run),
        toLiveDemoEvent({ type: MESSAGE.height, height: 56 }, run),
        error(
          'ResizeObserver loop completed with undelivered notifications.',
          0,
        ),
      ]).toStrictEqual([undefined, undefined, undefined]);
    });
  });
});
