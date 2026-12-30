import { useCallback, useEffect, useRef, useState } from 'react';

import { REST_POSE, swimPose } from '@/components/site/brand-icons/logo-shape';
import type { LogoPose } from '@/components/site/brand-icons/logo-shape';

const SWIM_MS = 1900;
// ページを移った直後はコマが落ちる。落ちたぶんの時間をそのまま進めると姿が飛ぶので、
// 1 コマで進める時間に上限を置く。短すぎると、遅い端末で泳ぎが間延びする
const MAX_FRAME_MS = 50;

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
    let elapsed = 0;
    let lastFrameAt: number | null = null;
    const step = (now: number): void => {
      elapsed += Math.min(MAX_FRAME_MS, now - (lastFrameAt ?? now));
      lastFrameAt = now;
      const progress = elapsed / SWIM_MS;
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
