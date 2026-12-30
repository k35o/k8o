'use client';

import { useRef } from 'react';
import type { FC } from 'react';

import { useWater } from '@/components/site/water/use-water';

import styles from './light-rays.module.css';

/** 水面から差す光。水が動くと、ゆっくり傾く */
export const LightRays: FC = () => {
  const ref = useRef<HTMLDivElement>(null);

  useWater(({ flow, stir, phase }) => {
    if (ref.current !== null) {
      const degrees =
        Math.sin(phase / 4) * 2 * Math.min(1, stir * 2) - flow * 2;
      ref.current.style.rotate = `${degrees.toFixed(2)}deg`;
    }
    return false;
  });

  return <div className={styles.root} ref={ref} />;
};
