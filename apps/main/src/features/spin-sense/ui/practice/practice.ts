import { TECHNIQUES } from '@repo/spin-sense';
import type { Technique } from '@repo/spin-sense';

/** 1問ぶんの結果。missed は、間違えたかヒントを見たか */
export type Attempt = {
  technique: Technique | undefined;
  seconds: number;
  missed: boolean;
};

type Stats = { count: number; averageSeconds: number; missRate: number };

const KEPT_PER_TECHNIQUE = 20;

/** これだけ解いたら、次に難しい考え方も出す */
const ATTEMPTS_TO_UNLOCK_NEXT = 2;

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

/** 出題する考え方を選ぶ。やさしい順に増やし、間違えたものと時間のかかるものを多めに出す */
export const chooseTechnique = (
  attempts: readonly Attempt[],
  random: () => number = Math.random,
): Technique => {
  const newest = TECHNIQUES.findIndex(
    (technique) =>
      (statsOf(attempts, technique)?.count ?? 0) < ATTEMPTS_TO_UNLOCK_NEXT,
  );
  const unlocked = newest === -1 ? TECHNIQUES : TECHNIQUES.slice(0, newest + 1);
  const overallSeconds =
    attempts.reduce((sum, { seconds }) => sum + seconds, 0) /
    Math.max(attempts.length, 1);
  const weighted = unlocked.map((technique) => {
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
  return 'pair';
};
