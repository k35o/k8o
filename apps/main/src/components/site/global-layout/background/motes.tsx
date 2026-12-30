'use client';

import { useRef } from 'react';
import type { FC } from 'react';

import { useWater } from '@/components/site/water/use-water';

import styles from './motes.module.css';

const COUNT = 22;
// 上下の端の外で折り返し、粒が急に現れないようにする
const MARGIN = 10;
const DRIFT_PER_FLOW = 0.34;

type Mote = { left: number; top: number; closeness: number };

// 本文の後ろは避け、左右の端の 1 割にだけ置く
const MOTES: Mote[] = Array.from({ length: COUNT }, (_, index) => ({
  left:
    index % 2 === 0
      ? ((index * 53) % 100) / 10
      : 100 - ((index * 37) % 100) / 10,
  top: (index * 97) % 100,
  closeness: 0.35 + ((index * 7) % 10) / 14,
}));

const wrap = (value: number, size: number): number =>
  ((value % size) + size) % size;

/** 水に漂う粒。近い粒ほど大きく、速く流れる */
export const Motes: FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const drift = useRef(0);

  useWater(({ flow, phase }, ms) => {
    const svg = svgRef.current;
    if (svg === null) return false;
    drift.current += flow * ms * DRIFT_PER_FLOW;
    const height = svg.clientHeight;
    for (const [index, circle] of [
      ...svg.querySelectorAll('circle'),
    ].entries()) {
      const mote = MOTES[index];
      if (mote === undefined) continue;
      const rest = (mote.top / 100) * height;
      const y =
        wrap(
          rest - drift.current * mote.closeness + MARGIN,
          height + MARGIN * 2,
        ) - MARGIN;
      const x = Math.sin(phase / 3 + index * 1.7) * 9 * mote.closeness;
      circle.style.translate = `${x.toFixed(1)}px ${(y - rest).toFixed(1)}px`;
    }
    return false;
  });

  return (
    <svg aria-hidden="true" className={styles.root} ref={svgRef}>
      {MOTES.map(({ left, top, closeness }) => (
        <circle
          cx={`${left.toFixed(1)}%`}
          cy={`${top.toFixed(1)}%`}
          key={`${left}-${top}`}
          opacity={(0.18 + closeness * 0.3).toFixed(2)}
          r={(1 + closeness * 2.5).toFixed(1)}
        />
      ))}
    </svg>
  );
};
