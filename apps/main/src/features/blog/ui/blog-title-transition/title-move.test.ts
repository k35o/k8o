import { describe, expect, it } from 'vitest';

import { planTitleMove } from './title-move';
import type { Box } from './title-move';

const HEADING: Box = { x: 100, y: 200, width: 600, height: 32 };

const rowAt = (y: number): Box => ({ x: 100, y, width: 500, height: 24 });

const travelOf = (from: Box): number => {
  const [start] = planTitleMove(from, HEADING).group.keyframes;
  const { x, y } =
    /translate\((?<x>[-\d.]+)px, (?<y>[-\d.]+)px\)/u.exec(
      String(start?.['transform']),
    )?.groups ?? {};
  return Math.hypot(Number(x) - HEADING.x, Number(y) - HEADING.y);
};

const endOf = ({ delay = 0, duration }: KeyframeAnimationOptions): number =>
  delay + Number(duration);

describe('planTitleMove', () => {
  it('近い行の題名は、元の場所から見出しへ動く', () => {
    expect(travelOf(rowAt(270))).toBeCloseTo(70);
  });

  it('遠い行の題名も、動くのは 100px まで', () => {
    expect(travelOf(rowAt(900))).toBeCloseTo(100);
    expect(travelOf(rowAt(-900))).toBeCloseTo(100);
  });

  it('遠い行の題名は、枠が離れていても元の場所で消える', () => {
    const move = planTitleMove(rowAt(900), HEADING);

    // 枠は見出しの 100px 下から動くので、元の場所までの残りを戻す
    expect(move.old.keyframes).toStrictEqual([
      { opacity: 1, transform: 'translate(0.0px, 600.0px)' },
      { opacity: 0, transform: 'translate(0.0px, 600.0px)' },
    ]);
  });

  it.each([200, 270, 900])('%ipx の行からでも、0.3 秒までに着く', (y) => {
    const move = planTitleMove(rowAt(y), HEADING);

    expect(
      Math.max(
        endOf(move.group.options),
        endOf(move.old.options),
        endOf(move.new.options),
      ),
    ).toBeLessThanOrEqual(300);
  });
});
