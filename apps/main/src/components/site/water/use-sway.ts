import { useRef } from 'react';
import type { RefObject } from 'react';

import { at, smoothPath } from '@/shared/svg/smooth-path';
import type { PathPoint } from '@/shared/svg/smooth-path';

import { createStrand, samplePath } from './strand';
import type { Strand } from './strand';
import { useWater } from './use-water';

type Swaying = {
  path: SVGPathElement;
  strand: Strand;
  dots: Array<{ circle: Element; pointIndex: number; offset: PathPoint }>;
};

const nearestIndex = (
  points: readonly PathPoint[],
  [x, y]: PathPoint,
): number => {
  const distances = points.map(([px, py]) => Math.hypot(px - x, py - y));
  return distances.indexOf(Math.min(...distances));
};

const hang = (svg: SVGSVGElement, flipped: boolean): Swaying[] =>
  [...svg.querySelectorAll<SVGPathElement>('path[data-give]')].map(
    (path, order) => {
      const points = samplePath(path);
      const circles = path.nextElementSibling?.querySelectorAll('circle') ?? [];
      return {
        path,
        strand: createStrand(points, {
          order,
          flipped,
          give: Number(path.dataset['give']),
        }),
        // 点は足のいちばん近い所に留め、足と一緒に動かす
        dots: [...circles].map((circle) => {
          const center: PathPoint = [
            circle.cx.baseVal.value,
            circle.cy.baseVal.value,
          ];
          const pointIndex = nearestIndex(points, center);
          const [x, y] = points[pointIndex] ?? center;
          return {
            circle,
            pointIndex,
            offset: [center[0] - x, center[1] - y],
          };
        }),
      };
    },
  );

const draw = ({ path, strand, dots }: Swaying): void => {
  const points = strand.points();
  const [root] = points;
  if (root === undefined) return;
  path.setAttribute('d', `M${at(...root)}${smoothPath(points)}`);
  for (const { circle, pointIndex, offset } of dots) {
    const [x, y] = points[pointIndex] ?? root;
    circle.setAttribute('cx', (x + offset[0]).toFixed(1));
    circle.setAttribute('cy', (y + offset[1]).toFixed(1));
  }
};

/**
 * 絵の中の `data-give` を付けた線を、水に揺らす。値は揺れの大きさで、1 がふつう。
 * 線のすぐ次の要素に円があれば、線に留めて一緒に動かす
 */
export const useSway = (
  svgRef: RefObject<SVGSVGElement | null>,
  { flipped = false }: { flipped?: boolean } = {},
): void => {
  const swaying = useRef<Swaying[] | null>(null);

  // 毎コマ React で描き直さず、線の形だけを書き換える
  useWater((water, ms) => {
    if (svgRef.current === null) return false;
    swaying.current ??= hang(svgRef.current, flipped);
    let isMoving = false;
    for (const line of swaying.current) {
      isMoving = line.strand.bend(water, ms) || isMoving;
      draw(line);
    }
    return isMoving;
  });
};
