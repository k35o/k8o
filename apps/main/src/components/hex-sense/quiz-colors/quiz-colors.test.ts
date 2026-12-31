import { describe, expect, it } from 'vitest';

import { generateDistractors } from './quiz-colors';

describe('generateDistractors', () => {
  describe('正常系', () => {
    it.each(['000000', '7f7f7f', 'ffffff', '0a80f5'])(
      '正解が %s のとき、頼んだ数だけ、正解と違う6桁の色を返す',
      (correct) => {
        const distractors = generateDistractors(correct, 3);

        expect(distractors).toHaveLength(3);
        for (const distractor of distractors) {
          expect(distractor).toMatch(/^[0-9a-f]{6}$/u);
          expect(distractor).not.toBe(correct);
        }
      },
    );
  });
});
