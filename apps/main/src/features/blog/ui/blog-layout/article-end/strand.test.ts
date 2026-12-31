import { describe, expect, it } from 'vitest';

import type { PathPoint } from '@/shared/svg/smooth-path';

import { createStrand } from './strand';

const HANGING: PathPoint[] = Array.from({ length: 20 }, (_, index) => [
  0,
  index * 10,
]);
const FRAME = 16;
const CALM = { stir: 0, phase: 0 };

const tipOf = (points: readonly PathPoint[]): PathPoint =>
  points.at(-1) ?? [Number.NaN, Number.NaN];

const lengthOf = (points: readonly PathPoint[]): number =>
  points
    .slice(1)
    .reduce(
      (sum, [x, y], index) =>
        sum +
        Math.hypot(
          x - (points[index]?.[0] ?? 0),
          y - (points[index]?.[1] ?? 0),
        ),
      0,
    );

describe('createStrand', () => {
  it('曲げる前は、渡した点のとおりに並ぶ', () => {
    const [x, y] = tipOf(createStrand(HANGING, { order: 0 }).points());

    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(190);
  });

  it('揺れると先ほど大きく振れ、根元と長さは変わらない', () => {
    const strand = createStrand(HANGING, { order: 0 });
    let nearRoot = 0;
    let tip = 0;
    for (let index = 0; index < 300; index += 1) {
      strand.bend({ stir: 1, phase: index / 20 }, FRAME);
      const points = strand.points();
      nearRoot = Math.max(nearRoot, Math.abs(points[5]?.[0] ?? 0));
      tip = Math.max(tip, Math.abs(tipOf(points)[0]));
    }
    const points = strand.points();

    expect(points[0]).toStrictEqual([0, 0]);
    expect(tip).toBeGreaterThan(nearRoot * 2);
    expect(lengthOf(points)).toBeCloseTo(190);
  });

  it('波が止むと、元の形の近くで止まる', () => {
    const strand = createStrand(HANGING, { order: 0 });
    for (let index = 0; index < 60; index += 1) {
      strand.bend({ stir: 1, phase: index / 20 }, FRAME);
    }
    let frames = 0;
    while (strand.bend(CALM, FRAME) && frames < 600) frames += 1;

    expect(frames * FRAME).toBeLessThan(3000);
    expect(Math.abs(tipOf(strand.points())[0])).toBeLessThan(10);
  });
});
