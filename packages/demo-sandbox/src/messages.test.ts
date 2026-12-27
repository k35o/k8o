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
    it('長い行き先は、200字で切る', () => {
      expect(
        readFrameMessage({
          type: MESSAGE.blocked,
          by: 'navigation',
          what: 'あ'.repeat(201),
        }),
      ).toStrictEqual({
        type: MESSAGE.blocked,
        by: 'navigation',
        what: 'あ'.repeat(200),
      });
    });
  });
});
