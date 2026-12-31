import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';

import { at, smoothPath } from '@/shared/svg/smooth-path';

import { createStrand, samplePath } from './strand';
import type { Strand } from './strand';

type Swaying = { path: SVGPathElement; strand: Strand };

const STIR = 0.55;
const CALM_STIR = 0.02;
const FADE_MS = 800;
const RADIANS_PER_MS = 0.0021;
// コマが落ちたぶんの時間をそのまま進めると、揺れが跳ねる
const MAX_FRAME_MS = 34;

const hang = (svg: SVGSVGElement): Swaying[] =>
  [...svg.querySelectorAll<SVGPathElement>('path[data-give]')].map(
    (path, order) => ({
      path,
      strand: createStrand(samplePath(path), {
        order,
        give: Number(path.dataset['give']),
      }),
    }),
  );

const draw = ({ path, strand }: Swaying): void => {
  const points = strand.points();
  const [root] = points;
  if (root === undefined) return;
  path.setAttribute('d', `M${at(...root)}${smoothPath(points)}`);
};

/**
 * 絵の中の `data-give` を付けた線を揺らす関数を返す。値は揺れの大きさで、1 がふつう。
 * 呼ぶと一度揺れて、ひとりでに静まる
 */
export const useSway = (
  svgRef: RefObject<SVGSVGElement | null>,
): (() => void) => {
  const swaying = useRef<Swaying[] | null>(null);
  const frame = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    },
    [],
  );

  return useCallback((): void => {
    if (
      svgRef.current === null ||
      frame.current !== null ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const lines = (swaying.current ??= hang(svgRef.current));
    let stir = STIR;
    let phase = 0;
    let lastFrameAt: number | null = null;
    // 毎コマ React で描き直さず、線の形だけを書き換える
    const step = (now: number): void => {
      const ms = Math.min(MAX_FRAME_MS, now - (lastFrameAt ?? now));
      lastFrameAt = now;
      stir *= Math.exp(-ms / FADE_MS);
      phase += ms * RADIANS_PER_MS;
      let isMoving = stir > CALM_STIR;
      for (const line of lines) {
        isMoving = line.strand.bend({ stir, phase }, ms) || isMoving;
        draw(line);
      }
      frame.current = isMoving ? requestAnimationFrame(step) : null;
    };
    frame.current = requestAnimationFrame(step);
  }, [svgRef]);
};
