import { describe, expect, it } from 'vitest';

import { isCalm, pushWater, STILL_WATER } from './water';
import type { Water } from './water';

const FRAME = 16;

const flow = (from: Water, velocity: number, ms: number): Water => {
  let water = from;
  for (let elapsed = 0; elapsed < ms; elapsed += FRAME) {
    water = pushWater(water, velocity, FRAME);
  }
  return water;
};

describe('pushWater', () => {
  it('下へスクロールすると正に、上へスクロールすると負に流れる', () => {
    expect(flow(STILL_WATER, 1, 200).flow).toBeGreaterThan(0);
    expect(flow(STILL_WATER, -1, 200).flow).toBeLessThan(0);
  });

  it('スクロールを止めてもすぐには止まらず、4 秒以内に静まる', () => {
    const scrolled = flow(STILL_WATER, 3, 900);

    expect(isCalm(flow(scrolled, 0, 500))).toBe(false);
    expect(isCalm(flow(scrolled, 0, 4000))).toBe(true);
  });

  it('ページの先頭へ飛んでも、ふつうの速いスクロールより強く流れない', () => {
    expect(pushWater(STILL_WATER, -400, FRAME)).toStrictEqual(
      pushWater(STILL_WATER, -3, FRAME),
    );
  });
});
