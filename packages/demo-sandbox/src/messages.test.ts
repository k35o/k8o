import { describe, expect, it } from 'vitest';

import { MESSAGE, readFrameMessage } from './messages.ts';

describe('readFrameMessage', () => {
  describe('正常系', () => {
    it('ready と height を読む', () => {
      expect(readFrameMessage({ type: MESSAGE.ready })).toStrictEqual({
        type: MESSAGE.ready,
      });
      expect(
        readFrameMessage({ type: MESSAGE.height, height: 56 }),
      ).toStrictEqual({ type: MESSAGE.height, height: 56 });
    });
  });

  describe('異常系', () => {
    it('形の違う値は読まない', () => {
      expect(readFrameMessage(MESSAGE.ready)).toBeUndefined();
      expect(readFrameMessage(null)).toBeUndefined();
      expect(readFrameMessage({ type: 'other' })).toBeUndefined();
    });

    it('記事に出さない知らせ（エラーと、止めたもの）は読まない', () => {
      for (const message of [
        { type: MESSAGE.error, message: 'だめ', line: 3 },
        { type: MESSAGE.blocked, by: 'navigation', what: '/about' },
      ]) {
        expect(readFrameMessage(message)).toBeUndefined();
      }
    });

    it('数でない、負の、有限でない高さは読まない', () => {
      for (const height of ['56', -1, Number.POSITIVE_INFINITY, Number.NaN]) {
        expect(
          readFrameMessage({ type: MESSAGE.height, height }),
        ).toBeUndefined();
      }
    });
  });
});
