import { reasonFor } from '@repo/spin-sense';
import { describe, expect, it } from 'vitest';

import {
  TUTORIAL_BOARD,
  TUTORIAL_CELL,
  TUTORIAL_SIGNS,
  TUTORIAL_STEPS,
} from './tutorial-steps';

const INDEXES = [0, 1, 2, 3, 4, 5];

const LINE_CELLS = [
  ...INDEXES.map((row) => INDEXES.map((column) => row * 6 + column)),
  ...INDEXES.map((column) => INDEXES.map((row) => row * 6 + column)),
];

describe('TUTORIAL_STEPS', () => {
  describe('正常系', () => {
    it('すべて埋めた盤面は、教えるルールを3つとも守り、問題の続きになっている', () => {
      const solution = TUTORIAL_STEPS[1].board;

      for (const cells of LINE_CELLS) {
        const text = cells
          .map((cell) => (solution[cell] === 'up' ? 'u' : 'd'))
          .join('');
        expect(text.replaceAll('d', '')).toBe('uuu');
        expect(text).not.toMatch(/uuu|ddd/u);
      }
      for (const { first, second, relation } of TUTORIAL_SIGNS) {
        expect(solution[first] === solution[second]).toBe(relation === 'same');
      }
      expect(
        TUTORIAL_BOARD.every(
          (arrow, cell) => arrow === null || arrow === solution[cell],
        ),
      ).toBe(true);
    });

    it('最後に押すマスは、2つ並びで↓に決まる', () => {
      expect(
        reasonFor(TUTORIAL_BOARD, TUTORIAL_SIGNS, TUTORIAL_CELL),
      ).toMatchObject({ technique: 'pair', arrow: 'down' });
    });
  });
});
