import type { Arrow } from '@repo/spin-sense';

/**
 * マスを押してから判定するまでの時間。↓にする途中の↑を、間違いにしない。
 * ↓は、もう一度押して取り消すか迷う時間のぶん長く待つ
 */
export const JUDGE_DELAY_MS = {
  up: 500,
  down: 1000,
} as const satisfies Record<Arrow, number>;
