import type { PathPoint } from '@/shared/svg/smooth-path';

import type { Water } from './water';

/**
 * 水に揺れる 1 本の足。等しい長さの節の、向きだけを曲げる。
 * 根元の節は流れにすぐ従い、先の節は手前に引かれて遅れてついてくる
 */
export type Strand = {
  /** 曲げてから、まだ動いているかを返す */
  bend: (water: Water, ms: number) => boolean;
  points: () => PathPoint[];
};

type StrandOptions = {
  /** 何本目か。足どうしの揺れをずらす */
  order: number;
  /** 逆さに置いた足。流れに押される向きが逆になる */
  flipped?: boolean;
  /** 揺れの大きさ。1 がふつう */
  give?: number;
};

const ROOT_STIFFNESS = 46;
const TIP_STIFFNESS = 9;
const DAMPING = 0.92;
const STILL_SPEED = 0.04;

export const createStrand = (
  rest: readonly PathPoint[],
  { order, flipped = false, give = 1 }: StrandOptions,
): Strand => {
  const [root] = rest;
  if (root === undefined || rest.length < 3) {
    throw new TypeError('createStrand: 足には 3 つ以上の点が要る');
  }
  const segments = rest.slice(1).map(([x, y], index) => {
    const [fromX, fromY] = rest[index] ?? root;
    return {
      angle: Math.atan2(y - fromY, x - fromX),
      length: Math.hypot(x - fromX, y - fromY),
    };
  });
  const side = flipped ? -1 : 1;
  let bends = segments.map(() => 0);
  let speeds = segments.map(() => 0);

  return {
    bend: ({ flow, stir, phase }, ms) => {
      const seconds = ms / 1000;
      const nextBends: number[] = [];
      const nextSpeeds: number[] = [];
      for (const [index, bend] of bends.entries()) {
        const ratio = index / (bends.length - 1);
        const wave = Math.sin(
          phase - ratio * 3.4 + order * 1.1 + (flipped ? 2 : 0),
        );
        const target =
          give *
          (-flow * side * (0.1 + 0.42 * ratio) +
            stir * wave * (0.1 + 0.5 * ratio));
        const stiffness =
          ROOT_STIFFNESS + (TIP_STIFFNESS - ROOT_STIFFNESS) * ratio;
        const previous = nextBends.at(-1) ?? 0;
        const speed = speeds[index] ?? 0;
        const nextSpeed =
          speed +
          (stiffness * (target - bend) +
            stiffness * 0.8 * (previous - bend) * ratio -
            2 * Math.sqrt(stiffness) * DAMPING * speed) *
            seconds;
        nextSpeeds.push(nextSpeed);
        nextBends.push(bend + nextSpeed * seconds);
      }
      bends = nextBends;
      speeds = nextSpeeds;
      return speeds.some((speed) => Math.abs(speed) > STILL_SPEED);
    },
    points: () => {
      const points: PathPoint[] = [root];
      let [x, y] = root;
      for (const [index, { angle, length }] of segments.entries()) {
        const bent = angle + (bends[index] ?? 0);
        x += Math.cos(bent) * length;
        y += Math.sin(bent) * length;
        points.push([x, y]);
      }
      return points;
    },
  };
};

const SEGMENTS = 19;

/** 描いてある線を、等しい長さの節に分ける */
export const samplePath = (path: SVGPathElement): PathPoint[] => {
  const total = path.getTotalLength();
  return Array.from({ length: SEGMENTS + 1 }, (_, index) => {
    const { x, y } = path.getPointAtLength((total * index) / SEGMENTS);
    return [x, y];
  });
};
