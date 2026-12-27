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
    it('読めない js は、js の中の行のまま知らせる', () => {
      expect(
        toLiveDemoEvent({ type: 'unreadable', message: 'だめ', line: 2 }, run),
      ).toStrictEqual({ type: 'unreadable', message: 'だめ', line: 2 });
    });

    it.each(['unreachable', 'stuck'] as const)(
      '動かせなかったとき（%s）は、固まったプロセスが消える10秒より長く待つように知らせる',
      (reason) => {
        expect(toLiveDemoEvent({ type: 'failed', reason }, run)).toStrictEqual({
          type: 'failed',
          reason,
          retryAfterMs: 11_000,
        });
      },
    );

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
    it('Firefox の例外の文から、js の URL と、その後ろを落とす', () => {
      const text =
        '[Exception... "Blocked."  nsresult: "0x805e0006 (NS_ERROR_CONTENT_BLOCKED)"';

      expect(
        error(
          `${text}  location: "JS frame :: data:text/javascript,a%20 :: a :: line 1"  data: no]`,
          11,
        ),
      ).toStrictEqual({ type: 'error', message: `${text}]`, line: 1 });
    });

    it('準備・高さ・エラーとしても届く WebAssembly の違反・ResizeObserver の繰り越しは、知らせにしない', () => {
      expect([
        toLiveDemoEvent({ type: MESSAGE.ready }, run),
        toLiveDemoEvent({ type: MESSAGE.height, height: 56 }, run),
        blocked('script-src', 'wasm-eval'),
        error(
          'ResizeObserver loop completed with undelivered notifications.',
          0,
        ),
      ]).toStrictEqual([undefined, undefined, undefined, undefined]);
    });
  });
});
