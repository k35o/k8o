import { describe, expect, it } from 'vitest';

import type { Arrow, Board, Sign } from './board.ts';
import { contradictionOf } from './contradiction.ts';
import { easiestReason, reasonFor } from './techniques.ts';

const ARROWS: Readonly<Record<string, Arrow>> = { u: 'up', d: 'down' };

/** 1行目だけに矢印のある盤面。u が↑、d が↓、. が空き */
const topRow = (row: string): Board =>
  Array.from({ length: 36 }, (_, cell) => ARROWS[row[cell] ?? '.'] ?? null);

const opposite = (first: number): Sign => ({
  first,
  second: first + 1,
  relation: 'opposite',
});

const same = (first: number): Sign => ({
  first,
  second: first + 1,
  relation: 'same',
});

const answer = (row: string, signs: readonly Sign[], cell: number) => {
  const reason = reasonFor(topRow(row), signs, cell);
  return reason === null ? null : [reason.technique, reason.arrow];
};

describe('reasonFor', () => {
  describe('正常系', () => {
    it('同じ矢印が2つ並んだら、両どなりは逆になる', () => {
      expect(answer('.uu...', [], 0)).toStrictEqual(['pair', 'down']);
      expect(answer('.uu...', [], 3)).toStrictEqual(['pair', 'down']);
    });

    it('同じ矢印にはさまれたら、逆になる', () => {
      expect(answer('..d.d.', [], 3)).toStrictEqual(['sandwich', 'up']);
    });

    it('= の相手とは同じ、× の相手とは逆になる', () => {
      expect(answer('u.....', [same(0)], 1)).toStrictEqual(['sign', 'up']);
      expect(answer('u.....', [opposite(0)], 1)).toStrictEqual([
        'sign',
        'down',
      ]);
      expect(answer('.u....', [opposite(0)], 0)).toStrictEqual([
        'sign',
        'down',
      ]);
    });

    it('同じ矢印が3つそろったら、残りは逆になる', () => {
      expect(answer('udu..u', [], 3)).toStrictEqual(['count', 'down']);
      expect(answer('udu..u', [], 4)).toStrictEqual(['count', 'down']);
    });

    it('入れると残りが3つ続いてしまう矢印は、入らない', () => {
      expect(answer('ud..u.', [], 5)).toStrictEqual(['run', 'down']);
    });

    it('× でつながった空きマスに1つずつ入るぶんを、数に入れる', () => {
      expect(answer('u...ud', [opposite(2)], 1)).toStrictEqual([
        'sign-count',
        'down',
      ]);
    });

    it('縦の列でも決まる', () => {
      const board = topRow('u.....').with(6, 'up');

      expect(reasonFor(board, [], 12)).toMatchObject({
        technique: 'pair',
        arrow: 'down',
        line: { direction: 'column', cells: [0, 6, 12, 18, 24, 30] },
      });
    });
  });

  describe('エッジケース', () => {
    it('どちらも入るマスは、まだ決まらない', () => {
      expect(answer('.uu...', [], 4)).toBeNull();
      expect(answer('ud..u.', [], 2)).toBeNull();
      expect(answer('......', [same(0)], 1)).toBeNull();
    });

    it('矢印の入っているマスは、決まるマスに数えない', () => {
      expect(answer('.uu...', [], 1)).toBeNull();
    });
  });
});

describe('easiestReason', () => {
  describe('正常系', () => {
    it('いくつかの考え方で決まるときは、やさしい方を選ぶ', () => {
      expect(easiestReason(topRow('.uu..d'), [opposite(4)])).toMatchObject({
        technique: 'pair',
        cell: 0,
      });
    });
  });

  describe('エッジケース', () => {
    it('どこも決まらなければ null', () => {
      expect(easiestReason(topRow('u.....'), [])).toBeNull();
    });
  });
});

describe('contradictionOf', () => {
  const explain = (row: string, signs: readonly Sign[], cell: number) => {
    const board = topRow(row);
    const reason = reasonFor(board, signs, cell);
    if (reason === null) throw new Error('決まるマスではない');
    return contradictionOf(board, signs, reason);
  };

  describe('正常系', () => {
    it('逆の矢印を入れると残りが3つ続くことを、その並びで示す', () => {
      expect(explain('ud..u.', [], 5)).toStrictEqual({
        kind: 'run',
        relations: [],
        fillings: [
          {
            arrows: ['up', 'down', 'down', 'down', 'up', 'up'],
            broken: [1, 2, 3],
          },
        ],
      });
    });

    it('逆の矢印が4つ以上になるときは、その矢印の位置を示す', () => {
      const { kind, relations, fillings } = explain('u...ud', [opposite(2)], 1);

      expect(kind).toBe('too-many');
      expect(relations).toStrictEqual([null, null, 'opposite', null, null]);
      expect(fillings).toHaveLength(1);
      expect(fillings[0]?.arrows[1]).toBe('up');
      expect(fillings[0]?.broken).toHaveLength(4);
    });
  });
});
