'use client';

import { useRef } from 'react';
import type { FC } from 'react';

import { useSway } from '@/components/site/water/use-sway';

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

export const DriftingLegs: FC<LegGroup> = ({ legs, far, flipped = false }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  useSway(svgRef, { flipped });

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
            <path d={d} data-give={0.6} key={d} />
          ))}
        </g>
      )}
      {legs.map(({ d, dots }) => (
        <g key={d}>
          <path className={styles.leg} d={d} data-give={1} />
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
