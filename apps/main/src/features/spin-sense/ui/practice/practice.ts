import { TECHNIQUES } from '@repo/spin-sense';
import type { Technique } from '@repo/spin-sense';

export const LEVELS = ['easy', 'normal', 'hard'] as const;

export type Level = (typeof LEVELS)[number];

/** 練習するもの。難易度か、考え方を1つ */
export type Practice = Level | Technique;

type Candidates = readonly [Technique, ...Technique[]];

const LEVEL_TECHNIQUES = {
  easy: ['pair', 'sandwich', 'sign'],
  normal: TECHNIQUES,
  hard: ['run', 'sign-count'],
} as const satisfies Record<Level, Candidates>;

export const isLevel = (practice: Practice): practice is Level =>
  LEVELS.some((level) => level === practice);

/** 練習するものから、出題する考え方の候補を出す */
export const techniquesOf = (practice: Practice): Candidates =>
  isLevel(practice) ? LEVEL_TECHNIQUES[practice] : [practice];

/** 1問ぶんの結果。missed は、間違えたかヒントを見たか */
export type Attempt = {
  technique: Technique | undefined;
  seconds: number;
  missed: boolean;
};

type Stats = { count: number; averageSeconds: number; missRate: number };

const KEPT_PER_TECHNIQUE = 20;

const LONGEST_SECONDS = 60;

export const addAttempt = (
  attempts: readonly Attempt[],
  attempt: Attempt,
): Attempt[] => {
  const added = [
    ...attempts,
    { ...attempt, seconds: Math.min(attempt.seconds, LONGEST_SECONDS) },
  ];
  const same = added.filter(({ technique }) => technique === attempt.technique);
  const dropped = new Set(same.slice(0, -KEPT_PER_TECHNIQUE));
  return added.filter((candidate) => !dropped.has(candidate));
};

export const statsOf = (
  attempts: readonly Attempt[],
  technique: Technique,
): Stats | null => {
  const own = attempts.filter((attempt) => attempt.technique === technique);
  if (own.length === 0) return null;
  return {
    count: own.length,
    averageSeconds:
      own.reduce((sum, { seconds }) => sum + seconds, 0) / own.length,
    missRate: own.filter(({ missed }) => missed).length / own.length,
  };
};

/** いちばん間違えている考え方。一度も間違えていなければ null */
export const weakestTechnique = (
  attempts: readonly Attempt[],
): Technique | null => {
  let weakest: { technique: Technique | null; missRate: number } = {
    technique: null,
    missRate: 0,
  };
  for (const technique of TECHNIQUES) {
    const missRate = statsOf(attempts, technique)?.missRate ?? 0;
    if (missRate > weakest.missRate) weakest = { technique, missRate };
  }
  return weakest.technique;
};

/** 候補から出題する考え方を選ぶ。間違えたものと時間のかかるものを多めに出す */
export const chooseTechnique = (
  attempts: readonly Attempt[],
  candidates: Candidates,
  random: () => number = Math.random,
): Technique => {
  const overallSeconds =
    attempts.reduce((sum, { seconds }) => sum + seconds, 0) /
    Math.max(attempts.length, 1);
  const weighted = candidates.map((technique) => {
    const stats = statsOf(attempts, technique);
    return {
      technique,
      weight:
        stats === null
          ? 2
          : 0.5 +
            stats.missRate * 3 +
            Math.min(3, stats.averageSeconds / Math.max(overallSeconds, 0.1)),
    };
  });
  let rest = random() * weighted.reduce((sum, { weight }) => sum + weight, 0);
  for (const { technique, weight } of weighted) {
    rest -= weight;
    if (rest < 0) return technique;
  }
  return candidates[0];
};
