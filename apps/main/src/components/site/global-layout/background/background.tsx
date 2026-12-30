import type { FC } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { cn } from '@/shared/class-name/cn';

import { DriftingLegs } from './drifting-legs';
import type { LegGroup } from './drifting-legs';
import { LightRays } from './light-rays';
import { Motes } from './motes';

import styles from './background.module.css';

const TOP_LEFT = {
  legs: [
    {
      d: 'M 6 -16 C 36 36, 18 86, 70 116 C 104 135, 92 182, 138 196',
      dots: [
        { cx: 58, cy: 104, r: 2 },
        { cx: 84, cy: 142, r: 2 },
        { cx: 112, cy: 180, r: 2 },
      ],
    },
    {
      d: 'M -16 26 C 40 44, 72 78, 72 124 C 72 158, 104 176, 116 208',
      dots: [
        { cx: 72, cy: 126, r: 1.8 },
        { cx: 104, cy: 176, r: 1.8 },
      ],
    },
    {
      d: 'M -8 72 C 28 80, 44 104, 40 140 C 38 162, 52 176, 70 186',
      dots: [
        { cx: 42, cy: 140, r: 1.8 },
        { cx: 60, cy: 182, r: 1.6 },
      ],
    },
  ],
  far: {
    transform: 'translate(-29 51) scale(1.07)',
    paths: [
      'M -16 26 C 40 44, 72 78, 72 124 C 72 158, 104 176, 116 208',
      'M 6 -16 C 36 36, 18 86, 70 116 C 104 135, 92 182, 138 196',
    ],
  },
} as const satisfies LegGroup;

const BOTTOM_RIGHT = {
  legs: [
    {
      d: 'M -10 12 C 52 32, 30 92, 80 126 C 112 148, 98 198, 134 216',
      dots: [
        { cx: 62, cy: 108, r: 1.8 },
        { cx: 96, cy: 160, r: 1.8 },
      ],
    },
    {
      d: 'M -6 52 C 32 72, 50 112, 46 152 C 43 186, 62 202, 82 216',
      dots: [{ cx: 50, cy: 150, r: 1.6 }],
    },
  ],
  far: {
    transform: 'translate(-31 73) scale(1.41)',
    paths: ['M -10 12 C 52 32, 30 92, 80 126 C 112 148, 98 198, 134 216'],
  },
  flipped: true,
} as const satisfies LegGroup;

export const Background: FC = () => (
  <div aria-hidden="true" className={styles.root}>
    <ErrorBoundary>
      <LightRays />
      <div className={styles.depth} />
      <div className={cn(styles.corner, styles.topLeft)}>
        <DriftingLegs {...TOP_LEFT} />
      </div>
      <div className={cn(styles.corner, styles.bottomRight)}>
        <DriftingLegs {...BOTTOM_RIGHT} />
      </div>
      <Motes />
    </ErrorBoundary>
    <div className={styles.grain} />
  </div>
);
