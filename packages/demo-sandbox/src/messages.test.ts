import { describe, expect, it } from 'vitest';

import { MESSAGE, readFrameMessage } from './messages.ts';

describe('readFrameMessage', () => {
  describe('正常系', () => {
    it.each([
      { type: MESSAGE.ready },
      { type: MESSAGE.height, height: 56 },
      { type: MESSAGE.error, message: 'だめ', line: 3 },
      { type: MESSAGE.error, message: 'だめ', line: undefined },
      { type: MESSAGE.blocked, by: 'navigation', what: '/about' },
      { type: MESSAGE.runnerReady },
    ])('%o を読む', (message) => {
      expect(readFrameMessage(message)).toStrictEqual(message);
    });
  });

  describe('異常系', () => {
    it.each([
      MESSAGE.ready,
      null,
      { type: 'other' },
      { type: MESSAGE.error, message: 1 },
      { type: MESSAGE.blocked, by: 'navigation' },
      { type: MESSAGE.blocked, what: '/about' },
    ])('形の違う値（%o）は読まない', (message) => {
      expect(readFrameMessage(message)).toBeUndefined();
    });

    it('数でない、負の、有限でない高さは読まない', () => {
      for (const height of ['56', -1, Number.POSITIVE_INFINITY, Number.NaN]) {
        expect(
          readFrameMessage({ type: MESSAGE.height, height }),
        ).toBeUndefined();
      }
    });
  });

  describe('エッジケース', () => {
    it('数でない行は、行の無いエラーとして読む', () => {
      expect(
        readFrameMessage({ type: MESSAGE.error, message: 'だめ', line: '3' }),
      ).toStrictEqual({
        type: MESSAGE.error,
        message: 'だめ',
        line: undefined,
      });
    });

    it.each([
      [500, 'あ'.repeat(500)],
      [501, `${'あ'.repeat(500)}…`],
    ])('%i字のエラーの文と行き先は、500字までを読む', (length, text) => {
      const sent = 'あ'.repeat(length);

      expect([
        readFrameMessage({ type: MESSAGE.error, message: sent }),
        readFrameMessage({ type: MESSAGE.blocked, by: 'call', what: sent }),
      ]).toStrictEqual([
        { type: MESSAGE.error, message: text, line: undefined },
        { type: MESSAGE.blocked, by: 'call', what: text },
      ]);
    });
  });
});
