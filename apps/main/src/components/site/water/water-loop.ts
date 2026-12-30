import { isCalm, pushWater, STILL_WATER } from './water';
import type { Water } from './water';

/** 水が動いたコマごとに呼ばれる。まだ揺れているあいだは true を返し、次のコマを頼む */
export type WaterListener = (water: Water, ms: number) => boolean;

// コマが落ちたぶんの時間をそのまま進めると、揺れが跳ねる
const MAX_FRAME_MS = 34;

const listeners = new Set<WaterListener>();
let water = STILL_WATER;
let frame: number | null = null;
let lastFrameAt: number | null = null;
let lastScrollY = 0;

const step = (now: number): void => {
  const elapsed = Math.max(1, now - (lastFrameAt ?? now - 16));
  lastFrameAt = now;
  const { scrollY } = window;
  const velocity = (scrollY - lastScrollY) / elapsed;
  lastScrollY = scrollY;

  const ms = Math.min(MAX_FRAME_MS, elapsed);
  water = pushWater(water, velocity, ms);
  let isMoving = !isCalm(water);
  for (const listener of listeners) {
    isMoving = listener(water, ms) || isMoving;
  }

  // 静まったら止め、読んでいるあいだは何も動かさない
  frame = isMoving ? requestAnimationFrame(step) : null;
  if (frame === null) lastFrameAt = null;
};

const wake = (): void => {
  if (
    frame !== null ||
    listeners.size === 0 ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  frame = requestAnimationFrame(step);
};

export const subscribeWater = (listener: WaterListener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** スクロールしなくても、水をかき混ぜて揺らす */
export const stirWater = (amount: number): void => {
  water = { ...water, stir: Math.max(water.stir, amount) };
  wake();
};

/** スクロールに水を押させる */
export const driveWaterByScroll = (): (() => void) => {
  lastScrollY = window.scrollY;
  window.addEventListener('scroll', wake, { passive: true });
  return () => {
    window.removeEventListener('scroll', wake);
  };
};
