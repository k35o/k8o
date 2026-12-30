export type PathPoint = readonly [x: number, y: number];

export const at = (x: number, y: number): string =>
  `${x.toFixed(1)} ${y.toFixed(1)}`;

/**
 * 最初の点に居るところから、残りの点をたどる線。点の中ほどを通る 2 次ベジェでつなぎ、角を立てない
 */
export const smoothPath = (points: readonly PathPoint[]): string =>
  points
    .slice(1)
    .map(([x, y], index) => {
      const next = points[index + 2];
      return next === undefined
        ? `L${at(x, y)}`
        : `Q${at(x, y)} ${at((x + next[0]) / 2, (y + next[1]) / 2)}`;
    })
    .join('');
