export type Water = {
  /** 水の流れ。正なら、下へスクロールして景色が上へ流れている */
  flow: number;
  /** かき混ぜられ具合。0 で凪、1 で大きく揺れる */
  stir: number;
  /** 揺れの位置（ラジアン） */
  phase: number;
};

export const STILL_WATER: Water = { flow: 0, stir: 0, phase: 0 };

// スクロールの速さ（px/ms）の上限。ページの先頭へ飛んだときに、水が跳ねないようにする
const MAX_VELOCITY = 3;
const FLOW_PER_VELOCITY = 0.62;
const STIR_PER_VELOCITY = 0.8;

// 近づくまでの時間（ms）。押されるとすぐ動き、止めるとゆっくり静まる
const FLOW_RISE = 110;
const FLOW_FALL = 420;
const STIR_RISE = 260;
const STIR_FALL = 800;

const RADIANS_PER_MS = 0.0021;
const CALM = 0.02;

const approach = (
  from: number,
  to: number,
  ms: number,
  settle: number,
): number => from + (to - from) * (1 - Math.exp(-ms / settle));

/** スクロールの速さ（px/ms）に `ms` だけ押された水 */
export const pushWater = (
  water: Water,
  velocity: number,
  ms: number,
): Water => {
  const pushed = Math.min(MAX_VELOCITY, Math.max(-MAX_VELOCITY, velocity));
  const flow = pushed * FLOW_PER_VELOCITY;
  const stir = Math.min(1, Math.abs(pushed) * STIR_PER_VELOCITY);
  return {
    flow: approach(
      water.flow,
      flow,
      ms,
      Math.abs(flow) > Math.abs(water.flow) ? FLOW_RISE : FLOW_FALL,
    ),
    stir: approach(
      water.stir,
      stir,
      ms,
      stir > water.stir ? STIR_RISE : STIR_FALL,
    ),
    phase: water.phase + ms * RADIANS_PER_MS,
  };
};

export const isCalm = (water: Water): boolean =>
  Math.abs(water.flow) + water.stir < CALM;
