'use client';

import { useRef } from 'react';
import type { FC } from 'react';

import { createStrand, samplePath } from '@/components/site/water/strand';
import type { Strand } from '@/components/site/water/strand';
import { useWater } from '@/components/site/water/use-water';
import { at, smoothPath } from '@/shared/svg/smooth-path';
import type { PathPoint } from '@/shared/svg/smooth-path';

import styles from './drifting-legs.module.css';

type Dot = { cx: number; cy: number; r: number };

type Leg = { d: string; dots: readonly Dot[] };

export type LegGroup = {
  legs: readonly Leg[];
  /** 奥に沈んで見える足は、太くぼんやり描き、小さく遅れて揺らす */
  far?: { transform: string; paths: readonly string[] };
  /** 逆さに置く隅では、流れに押される向きが逆になる */
  flipped?: boolean;
};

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

const hangLegs = (svg: SVGSVGElement, flipped: boolean): Swaying[] =>
  [...svg.querySelectorAll('path')].map((path, order) => {
    const points = samplePath(path);
    const isFar = path.dataset['depth'] === 'far';
    const circles = path.nextElementSibling?.querySelectorAll('circle') ?? [];
    return {
      path,
      strand: createStrand(points, { order, flipped, give: isFar ? 0.6 : 1 }),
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
  });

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

export const DriftingLegs: FC<LegGroup> = ({ legs, far, flipped = false }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const swaying = useRef<Swaying[] | null>(null);

  // 毎コマ React で描き直さず、線の形だけを書き換える
  useWater((water, ms) => {
    if (svgRef.current === null) return false;
    swaying.current ??= hangLegs(svgRef.current, flipped);
    let isMoving = false;
    for (const leg of swaying.current) {
      isMoving = leg.strand.bend(water, ms) || isMoving;
      draw(leg);
    }
    return isMoving;
  });

  return (
    <svg
      aria-hidden="true"
      className={styles.root}
      fill="none"
      ref={svgRef}
      viewBox="0 0 240 240"
    >
      {far !== undefined && (
        <g className={styles.far} transform={far.transform}>
          {far.paths.map((d) => (
            <path d={d} data-depth="far" key={d} />
          ))}
        </g>
      )}
      {legs.map(({ d, dots }) => (
        <g key={d}>
          <path className={styles.leg} d={d} />
          <g className={styles.dot}>
            {dots.map((dot) => (
              <circle key={`${dot.cx}-${dot.cy}`} {...dot} />
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
};
