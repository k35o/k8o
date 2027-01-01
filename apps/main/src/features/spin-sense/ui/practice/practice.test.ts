import type { Technique } from '@repo/spin-sense';
import { describe, expect, it } from 'vitest';

import {
  addAttempt,
  chooseTechnique,
  statsOf,
  techniquesOf,
  weakestTechnique,
} from './practice';
import type { Attempt, Practice } from './practice';

const attempt = (
  technique: Technique,
  { seconds = 5, missed = false }: Partial<Attempt> = {},
): Attempt => ({ technique, seconds, missed });

const times = (count: number, item: Attempt): Attempt[] =>
  Array.from({ length: count }, () => ({ ...item }));

/** 0 から 1 の手前までを等間隔に渡し、選ばれた考え方を数える */
const countChosen = (
  attempts: readonly Attempt[],
  practice: Practice,
): Map<Technique, number> => {
  const counts = new Map<Technique, number>();
  for (let step = 0; step < 100; step++) {
    const technique = chooseTechnique(
      attempts,
      techniquesOf(practice),
      () => step / 100,
    );
    counts.set(technique, (counts.get(technique) ?? 0) + 1);
  }
  return counts;
};

describe('weakestTechnique', () => {
  describe('正常系', () => {
    it('間違えた割合がいちばん高い考え方を返す', () => {
      expect(
        weakestTechnique([
          attempt('pair', { missed: true }),
          ...times(3, attempt('pair')),
          attempt('sign', { missed: true }),
          attempt('sign'),
          attempt('count'),
        ]),
      ).toBe('sign');
    });
  });

  describe('エッジケース', () => {
    it('すべて正解していれば、時間がかかっていても苦手にしない', () => {
      expect(
        weakestTechnique([
          attempt('pair', { seconds: 1 }),
          attempt('run', { seconds: 50 }),
        ]),
      ).toBeNull();
    });

    it('まだ解いていなければ null', () => {
      expect(weakestTechnique([])).toBeNull();
    });
  });
});

describe('statsOf', () => {
  describe('正常系', () => {
    it('その考え方だけの平均の秒数と、間違えた割合を返す', () => {
      expect(
        statsOf(
          [
            attempt('pair', { seconds: 2 }),
            attempt('pair', { seconds: 4, missed: true }),
            attempt('sign', { seconds: 30, missed: true }),
          ],
          'pair',
        ),
      ).toStrictEqual({ count: 2, averageSeconds: 3, missRate: 0.5 });
    });
  });

  describe('エッジケース', () => {
    it('解いていない考え方は null', () => {
      expect(statsOf([attempt('pair')], 'sign')).toBeNull();
    });
  });
});

describe('addAttempt', () => {
  describe('正常系', () => {
    it('考え方ごとに新しい20問だけを残し、ほかの考え方の結果は消さない', () => {
      const before = [
        attempt('sign', { seconds: 9 }),
        attempt('pair', { seconds: 1 }),
        ...times(19, attempt('pair', { seconds: 2 })),
      ];

      const after = addAttempt(before, attempt('pair', { seconds: 3 }));

      expect(after).toStrictEqual([
        attempt('sign', { seconds: 9 }),
        ...times(19, attempt('pair', { seconds: 2 })),
        attempt('pair', { seconds: 3 }),
      ]);
    });

    it('席を離れていた時間が平均を崩さないよう、60秒までにする', () => {
      expect(addAttempt([], attempt('pair', { seconds: 900 }))).toStrictEqual([
        attempt('pair', { seconds: 60 }),
      ]);
    });
  });
});

describe('chooseTechnique', () => {
  describe('正常系', () => {
    it('やさしいでは、やさしい3つの考え方だけを出す', () => {
      expect([...countChosen([], 'easy').keys()]).toStrictEqual([
        'pair',
        'sandwich',
        'sign',
      ]);
    });

    it('ふつうでは、6つの考え方すべてを出す', () => {
      expect([...countChosen([], 'normal').keys()]).toStrictEqual([
        'pair',
        'sandwich',
        'sign',
        'count',
        'run',
        'sign-count',
      ]);
    });

    it('むずかしいでは、はじめから難しい2つの考え方だけを出す', () => {
      expect([...countChosen([], 'hard').keys()]).toStrictEqual([
        'run',
        'sign-count',
      ]);
    });

    it('考え方を1つ選ぶと、それだけを出す', () => {
      expect([...countChosen([], 'count').keys()]).toStrictEqual(['count']);
    });

    it('間違えた考え方を多めに出す', () => {
      const counts = countChosen(
        [
          ...times(2, attempt('pair')),
          ...times(2, attempt('sandwich', { missed: true })),
          ...times(2, attempt('sign')),
        ],
        'easy',
      );

      expect(counts.get('sandwich')).toBeGreaterThan(counts.get('pair') ?? 0);
      expect(counts.get('sandwich')).toBeGreaterThan(counts.get('sign') ?? 0);
    });
  });
});
