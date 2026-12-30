// ロゴは、線を「中心線の向きと太さ」で持ち、描くときに輪郭へ起こす。向きを揺らすだけで、
// 太さを保ったまま足がなびく。座標は viewBox（1280 × 896）の升目で、点は [x, y, 太さ]

type Point = readonly [x: number, y: number, width: number];

type Line = {
  root: Point;
  // 隣り合う点の間の長さ。どの間も同じ
  step: number;
  // 点から次の点への向き（ラジアン）
  angles: readonly number[];
  widths: readonly number[];
};

export type LogoPose = {
  /** 傘の縮み具合。0 で開ききり、1 で縮みきる */
  squash: number;
  /** 足のなびきの大きさ（ラジアン） */
  wave: number;
  /** 足を伝わる波の位置（ラジアン） */
  phase: number;
  /** クラゲが k から浮き上がる高さ */
  lift: number;
};

export type LogoPaths = {
  k: string[];
  eight: string[];
  zero: string;
  bell: string;
  shade: string;
};

export const LOGO_WIDTH = 1280;
export const LOGO_HEIGHT = 896;

export const REST_POSE: LogoPose = { squash: 0, wave: 0, phase: 0, lift: 0 };

const POINT_COUNT = 26;
const CURVE_DIVISIONS = 20;

const K_STROKES: ReadonlyArray<readonly Point[]> = [
  [
    [322, 198, 74],
    [320, 254, 79],
    [298, 326, 76],
    [255, 430, 70],
    [208, 560, 72],
    [172, 668, 72],
    [160, 712, 68],
  ],
  [
    [214, 590, 20],
    [262, 520, 25],
    [330, 446, 41],
    [405, 410, 58],
    [466, 420, 70],
    [490, 428, 67],
  ],
  [
    [196, 660, 22],
    [236, 596, 38],
    [292, 566, 54],
    [342, 588, 60],
    [366, 648, 60],
    [396, 706, 54],
    [446, 720, 40],
    [498, 684, 20],
  ],
];

const EIGHT_TENTACLES: ReadonlyArray<readonly Point[]> = [
  [
    [868, 268, 34],
    [846, 338, 35],
    [806, 404, 41],
    [788, 470, 45],
    [728, 536, 51],
    [640, 596, 53],
    [574, 664, 51],
    [574, 730, 41],
    [622, 768, 28],
    [668, 776, 16],
  ],
  [
    [775, 262, 34],
    [752, 318, 37],
    [690, 372, 41],
    [618, 418, 55],
    [602, 492, 63],
    [668, 572, 60],
    [754, 634, 58],
    [778, 704, 53],
    [736, 788, 42],
    [668, 856, 26],
    [612, 884, 13],
  ],
];

const ZERO_TENTACLE: readonly Point[] = [
  [950, 282, 38],
  [934, 350, 28],
  [890, 452, 23],
  [864, 572, 23],
  [888, 682, 28],
  [966, 752, 35],
  [1062, 732, 51],
  [1124, 652, 66],
  [1134, 556, 66],
  [1098, 456, 48],
  [1046, 414, 28],
  [1006, 408, 12],
];

export const BELL = { x: 888, y: 300, tilt: 9.5 } as const;
const BELL_RADIUS = 208;
const BELL_HEIGHT = 250;

const mix = (from: number, to: number, ratio: number): number =>
  from + (to - from) * ratio;

const mixPoint = (from: Point, to: Point, ratio: number): Point => [
  mix(from[0], to[0], ratio),
  mix(from[1], to[1], ratio),
  mix(from[2], to[2], ratio),
];

const distance = (from: Point, to: Point): number =>
  Math.hypot(to[0] - from[0], to[1] - from[1]);

const pairs = (points: readonly Point[]): Array<readonly [Point, Point]> =>
  points.slice(1).map((point, index) => [points[index] ?? point, point]);

// 与えた点をすべて通る Catmull-Rom 曲線
const smoothThrough = (points: readonly Point[]): Point[] =>
  pairs(points).flatMap(([from, to], index) => {
    const before = points[index - 1] ?? from;
    const after = points[index + 2] ?? to;
    const along = (axis: 0 | 1, t: number): number =>
      0.5 *
      (2 * from[axis] +
        (to[axis] - before[axis]) * t +
        (2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis]) *
          t ** 2 +
        (3 * from[axis] - before[axis] - 3 * to[axis] + after[axis]) * t ** 3);
    const isLast = index === points.length - 2;
    return Array.from(
      { length: CURVE_DIVISIONS + (isLast ? 1 : 0) },
      (_, division): Point => {
        const t = division / CURVE_DIVISIONS;
        return [along(0, t), along(1, t), mix(from[2], to[2], t)];
      },
    );
  });

const toLine = (controlPoints: readonly Point[]): Line => {
  const segments = pairs(smoothThrough(controlPoints));
  const total = segments.reduce((sum, pair) => sum + distance(...pair), 0);
  const step = total / (POINT_COUNT - 1);

  const points: Point[] = [];
  let walked = 0;
  for (const [from, to] of segments) {
    const length = distance(from, to);
    while (
      points.length < POINT_COUNT - 1 &&
      points.length * step < walked + length
    ) {
      points.push(mixPoint(from, to, (points.length * step - walked) / length));
    }
    walked += length;
  }
  const end = segments.at(-1)?.[1];
  const root = points[0];
  if (end === undefined || root === undefined) {
    throw new TypeError('toLine: 線には 2 つ以上の点が要る');
  }
  points.push(end);

  return {
    root,
    step,
    angles: pairs(points).map(([from, to]) =>
      Math.atan2(to[1] - from[1], to[0] - from[0]),
    ),
    widths: points.map(([, , width]) => width),
  };
};

const toPoints = ({ root, step, angles, widths }: Line): Point[] => {
  const points = [root];
  let [x, y] = root;
  for (const [index, angle] of angles.entries()) {
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
    points.push([x, y, widths[index + 1] ?? 0]);
  }
  return points;
};

const at = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;

// 点の中ほどを通る 2 次ベジェでつなぎ、角を立てない
const smoothPath = (side: ReadonlyArray<readonly [number, number]>): string =>
  side
    .slice(1)
    .map(([x, y], index) => {
      const next = side[index + 2];
      return next === undefined
        ? `L${at(x, y)}`
        : `Q${at(x, y)} ${at((x + next[0]) / 2, (y + next[1]) / 2)}`;
    })
    .join('');

// 中心線の両側へ太さの半分ずつ離した輪郭。両端は丸める
const outline = (points: readonly Point[]): string => {
  const left: Array<readonly [number, number]> = [];
  const right: Array<readonly [number, number]> = [];
  for (const [index, point] of points.entries()) {
    const before = points[index - 1] ?? point;
    const after = points[index + 1] ?? point;
    const length = distance(before, after);
    const offsetX = ((before[1] - after[1]) / length) * (point[2] / 2);
    const offsetY = ((after[0] - before[0]) / length) * (point[2] / 2);
    left.push([point[0] + offsetX, point[1] + offsetY]);
    right.unshift([point[0] - offsetX, point[1] - offsetY]);
  }
  const cap = (point: Point, to: readonly [number, number]): string => {
    const radius = (point[2] / 2).toFixed(1);
    return `A${radius} ${radius} 0 0 0 ${at(...to)}`;
  };
  const [start] = left;
  const [turn] = right;
  const root = points[0];
  const tip = points.at(-1);
  if (
    start === undefined ||
    turn === undefined ||
    root === undefined ||
    tip === undefined
  ) {
    return '';
  }
  return `M${at(...start)}${smoothPath(left)}${cap(tip, turn)}${smoothPath(right)}${cap(root, start)}Z`;
};

// 縮んだ傘の幅に、足の根元を合わせる
const squashedWidth = (squash: number): number => 1 - 0.17 * squash;

const swayed = (line: Line, order: number, pose: LogoPose): Line => ({
  ...line,
  root: [
    (line.root[0] - BELL.x) * squashedWidth(pose.squash) + BELL.x,
    line.root[1],
    line.root[2],
  ],
  // 根元は小さく、先ほど大きくなびく
  angles: line.angles.map((angle, index) => {
    const ratio = index / (line.angles.length - 1);
    return (
      angle +
      pose.wave *
        Math.sin(ratio * 5 - pose.phase + order * 0.8) *
        (0.25 + ratio)
    );
  }),
});

const bellSize = (squash: number): { w: number; h: number } => ({
  w: BELL_RADIUS * squashedWidth(squash),
  h: BELL_HEIGHT * (1 + 0.1 * squash),
});

// 傘は縁の真ん中を原点に描く
const bellPath = (squash: number): string => {
  const { w, h } = bellSize(squash);
  return [
    `M${at(-w, 0)}`,
    `C${at(-w * 1.04, -h * 0.62)} ${at(-w * 0.58, -h)} ${at(0, -h)}`,
    `C${at(w * 0.58, -h)} ${at(w * 1.04, -h * 0.62)} ${at(w, 0)}`,
    `C${at(w * 1.02, h * 0.1)} ${at(w * 0.95, h * 0.15)} ${at(w * 0.88, h * 0.13)}`,
    `Q${at(w * 0.58, -h * 0.02)} ${at(w * 0.3, h * 0.1)}`,
    `Q${at(0, 0)} ${at(-w * 0.3, h * 0.1)}`,
    `Q${at(-w * 0.58, -h * 0.02)} ${at(-w * 0.88, h * 0.13)}`,
    `C${at(-w * 0.95, h * 0.15)} ${at(-w * 1.02, h * 0.1)} ${at(-w, 0)}Z`,
  ].join('');
};

// 傘の左側の、8 の足と同じ色の面
const shadePath = (squash: number): string => {
  const { w, h } = bellSize(squash);
  return [
    `M${at(-w, 0)}`,
    `C${at(-w * 1.04, -h * 0.62)} ${at(-w * 0.58, -h)} ${at(-w * 0.1, -h)}`,
    `C${at(-w * 0.42, -h * 0.72)} ${at(-w * 0.34, -h * 0.42)} ${at(-w * 0.06, -h * 0.28)}`,
    `C${at(w * 0.1, -h * 0.18)} ${at(w * 0.06, -h * 0.02)} ${at(w * 0.02, h * 0.05)}`,
    `Q${at(-w * 0.15, h * 0.05)} ${at(-w * 0.3, h * 0.1)}`,
    `Q${at(-w * 0.58, -h * 0.02)} ${at(-w * 0.88, h * 0.13)}`,
    `C${at(-w * 0.95, h * 0.15)} ${at(-w * 1.02, h * 0.1)} ${at(-w, 0)}Z`,
  ].join('');
};

const K_PATHS = K_STROKES.map((stroke) => outline(toPoints(toLine(stroke))));
const EIGHT_LINES = EIGHT_TENTACLES.map(toLine);
const ZERO_LINE = toLine(ZERO_TENTACLE);

export const logoPaths = (pose: LogoPose): LogoPaths => ({
  k: K_PATHS,
  eight: EIGHT_LINES.map((line, order) =>
    outline(toPoints(swayed(line, order, pose))),
  ),
  zero: outline(toPoints(swayed(ZERO_LINE, EIGHT_LINES.length, pose))),
  bell: bellPath(pose.squash),
  shade: shadePath(pose.squash),
});

// 0 から 1 へ、速さも加速も 0 で始まり 0 で終わる
const ease = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t ** 3 * (t * (6 * t - 15) + 10);
};

// `peak` で 1 になり、`end` で 0 に戻る山
const swell = (
  start: number,
  peak: number,
  end: number,
  value: number,
): number => ease(start, peak, value) * (1 - ease(peak, end, value));

/**
 * ひと泳ぎの途中の姿。`progress` は 0 から 1 で、両端は止まったロゴと同じ。
 * 傘が縮み、少し遅れて浮き、足は最後まで残って水に引かれる
 */
export const swimPose = (progress: number): LogoPose => {
  if (progress <= 0 || progress >= 1) return REST_POSE;
  return {
    squash: swell(0, 0.32, 0.85, progress),
    wave: 0.17 * swell(0, 0.42, 1, progress),
    phase: progress * 5,
    lift: 46 * swell(0.04, 0.46, 1, progress),
  };
};
