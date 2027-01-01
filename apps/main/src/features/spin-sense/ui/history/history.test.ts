import { createOneMovePuzzle } from '@repo/spin-sense';
import { describe, expect, it } from 'vitest';

import {
  openPuzzle,
  parsePuzzle,
  serializePuzzle,
  updateEntry,
} from './history';
import type { HistoryEntry } from './history';

const entry = (
  puzzle: string,
  result: Partial<HistoryEntry> = {},
): HistoryEntry => ({ puzzle, missed: false, seconds: undefined, ...result });

describe('serializePuzzle と parsePuzzle', () => {
  describe('正常系', () => {
    it('文字列にして戻しても、盤面と = と × と答えのマスが変わらない', () => {
      const { board, signs } = createOneMovePuzzle('sign');

      const parsed = parsePuzzle(serializePuzzle({ board, signs }));

      expect(parsed?.board).toStrictEqual(board);
      expect(parsed?.signs).toStrictEqual(signs);
      expect(parsed?.reason.technique).toBe('sign');
    });

    it('矢印と記号を読み取る', () => {
      const parsed = parsePuzzle(`uu${'.'.repeat(33)}d,10-11=,12-18x`);

      expect(parsed?.board.slice(0, 3)).toStrictEqual(['up', 'up', null]);
      expect(parsed?.board[35]).toBe('down');
      expect(parsed?.signs).toStrictEqual([
        { first: 10, second: 11, relation: 'same' },
        { first: 12, second: 18, relation: 'opposite' },
      ]);
      expect(parsed?.reason).toMatchObject({
        technique: 'pair',
        cell: 2,
        arrow: 'down',
      });
    });
  });

  describe('異常系', () => {
    it.each([
      ['空の文字列', ''],
      ['マスの数が足りない', 'uu.'],
      ['知らない字が混ざっている', `uu${'.'.repeat(33)}?`],
      ['どのマスも決まらない', '.'.repeat(36)],
    ])('%sなら null を返す', (_, text) => {
      expect(parsePuzzle(text)).toBeNull();
    });
  });
});

describe('openPuzzle', () => {
  describe('正常系', () => {
    it('新しい問題を、まだ解いていない問題として先頭に足す', () => {
      expect(openPuzzle([entry('a', { seconds: 3 })], 'b')).toStrictEqual([
        entry('b'),
        entry('a', { seconds: 3 }),
      ]);
    });

    it('前に開いた問題は、結果を引き継いで先頭に移す', () => {
      expect(
        openPuzzle([entry('a'), entry('b', { missed: true }), entry('c')], 'b'),
      ).toStrictEqual([entry('b', { missed: true }), entry('a'), entry('c')]);
    });
  });

  describe('エッジケース', () => {
    it('20件を超えたら、いちばん古いものから消す', () => {
      const history = Array.from({ length: 20 }, (_, index) =>
        entry(`${index}`),
      );

      const opened = openPuzzle(history, 'new');

      expect(opened).toHaveLength(20);
      expect(opened[0]?.puzzle).toBe('new');
      expect(opened.at(-1)?.puzzle).toBe('18');
    });
  });
});

describe('updateEntry', () => {
  describe('正常系', () => {
    it('渡した問題の結果だけを変える', () => {
      expect(
        updateEntry([entry('a'), entry('b', { missed: true })], 'b', {
          seconds: 4,
        }),
      ).toStrictEqual([entry('a'), entry('b', { missed: true, seconds: 4 })]);
    });
  });
});
