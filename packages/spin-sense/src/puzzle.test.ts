import { describe, expect, it } from 'vitest';

import type { Arrow, Board, Sign } from './board.ts';
import { createOneMovePuzzle } from './puzzle.ts';
import { TECHNIQUES } from './techniques.ts';

/** 同じ種からは同じ並びを返す乱数 */
const seeded = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
};

const INDEXES = [0, 1, 2, 3, 4, 5];

const LINE_CELLS = [
  ...INDEXES.map((row) => INDEXES.map((column) => row * 6 + column)),
  ...INDEXES.map((column) => INDEXES.map((row) => row * 6 + column)),
];

// パッケージの処理は使わず、ルールをここで書き直して確かめる。矢印は u と d の1字で表す
const write = (arrow: Arrow | null | undefined): string =>
  arrow === 'up' ? 'u' : arrow === 'down' ? 'd' : '.';

const ALL_LINES = Array.from({ length: 64 }, (_, bits) =>
  INDEXES.map((index) => ((bits >> index) & 1 ? 'd' : 'u')).join(''),
);

const follows = (text: string, cells: number[], signs: readonly Sign[]) =>
  !/uuu|ddd|(?:u.*){4}|(?:d.*){4}/u.test(text) &&
  signs.every(({ first, second, relation }) => {
    const a = text[cells.indexOf(first)];
    const b = text[cells.indexOf(second)];
    if (a === undefined || b === undefined || a === '.' || b === '.') {
      return true;
    }
    return (a === b) === (relation === 'same');
  });

const read = (board: Board, cells: number[]): string =>
  cells.map((cell) => write(board[cell])).join('');

/** 盤全体の埋め方を総当たりで数える。2つ見つけたらやめる */
const countSolutions = (board: Board, signs: readonly Sign[]): number => {
  const cell = board.indexOf(null);
  if (cell === -1) return 1;
  let found = 0;
  for (const arrow of ['up', 'down'] as const) {
    const next = board.with(cell, arrow);
    const isPossible = LINE_CELLS.filter((cells) => cells.includes(cell)).every(
      (cells) => follows(read(next, cells), cells, signs),
    );
    if (isPossible) found += countSolutions(next, signs);
    if (found > 1) return found;
  }
  return found;
};

/** 1本の列だけを見て決まるマス */
const settledByOneLine = (board: Board, signs: readonly Sign[]): number[] => {
  const settled = LINE_CELLS.flatMap((cells) => {
    const given = read(board, cells);
    const possible = ALL_LINES.filter(
      (text) =>
        INDEXES.every(
          (index) => given[index] === '.' || given[index] === text[index],
        ) && follows(text, cells, signs),
    );
    return cells.filter(
      (_, index) =>
        given[index] === '.' &&
        new Set(possible.map((text) => text[index])).size === 1,
    );
  });
  return [...new Set(settled)];
};

type Technique = (typeof TECHNIQUES)[number];

const puzzles = new Map<
  Technique,
  Array<ReturnType<typeof createOneMovePuzzle>>
>();

/** 手筋ごとの 8 問。同じ種からは毎回同じ問題ができるので、一度作ったものを使い回す */
const puzzlesOf = (technique: Technique) => {
  const known = puzzles.get(technique);
  if (known !== undefined) {
    return known;
  }
  const random = seeded(20_270_102);
  const made = Array.from({ length: 8 }, () =>
    createOneMovePuzzle(technique, random),
  );
  puzzles.set(technique, made);
  return made;
};

describe('createOneMovePuzzle', () => {
  describe('正常系', () => {
    it.each(TECHNIQUES)(
      '%s の問題は、次に決まるマスが盤全体で1つだけ',
      (technique) => {
        for (const { board, signs } of puzzlesOf(technique)) {
          expect(settledByOneLine(board, signs)).toHaveLength(1);
        }
      },
    );

    it.each(TECHNIQUES)(
      '%s の問題は、最後まで埋めたときの答えが1つだけ',
      (technique) => {
        for (const { board, signs } of puzzlesOf(technique)) {
          expect(countSolutions(board, signs)).toBe(1);
        }
      },
    );

    it('答えは、どの列もルールを守り、問題に入っている矢印と食い違わない', () => {
      for (const { board, signs, solution } of puzzlesOf('pair')) {
        for (const cells of LINE_CELLS) {
          const text = read(solution, cells);
          expect(text).toMatch(/^[ud]{6}$/u);
          expect(follows(text, cells, signs)).toBe(true);
        }
        expect(
          board.every(
            (arrow, cell) => arrow === null || arrow === solution[cell],
          ),
        ).toBe(true);
      }
    });

    it('呼ぶたびに違う問題を作る', () => {
      const boards = puzzlesOf('sandwich').map(({ board }) =>
        board.map(write).join(''),
      );

      expect(new Set(boards).size).toBe(8);
    });
  });
});
