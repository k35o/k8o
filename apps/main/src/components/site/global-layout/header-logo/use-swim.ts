import { useCallback, useEffect, useRef, useState } from 'react';

import { REST_POSE, swimPose } from '@/components/site/brand-icons/logo-shape';
import type { LogoPose } from '@/components/site/brand-icons/logo-shape';

const SWIM_MS = 1300;

/** ロゴの今の姿と、ひと泳ぎさせる関数。泳いでいるあいだに呼んでも、泳ぎ直さない */
export const useSwim = (): [pose: LogoPose, swim: () => void] => {
  const [pose, setPose] = useState(REST_POSE);
  const frame = useRef<number | null>(null);

  const swim = useCallback((): void => {
    if (
      frame.current !== null ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const startedAt = performance.now();
    const step = (now: number): void => {
      const progress = (now - startedAt) / SWIM_MS;
      setPose(swimPose(progress));
      frame.current = progress < 1 ? requestAnimationFrame(step) : null;
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  useEffect(
    () => () => {
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
        frame.current = null;
      }
    },
    [],
  );

  return [pose, swim];
};
