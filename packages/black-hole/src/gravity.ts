/** 影（光が戻ってこない円）の半径。長さはどれも、アインシュタイン半径を1とする */
export const SHADOW = 0.45;

/** レンズが届く半径 */
export const REACH = 3;

export type Point = { x: number; y: number };
export type Body = Point & { vx: number; vy: number };
export type Hole = Point & { radius: number };
export type Box = { width: number; height: number };

// 重力は無限に届くが、描ける範囲には端がある。端で絵が切れないよう、外側の半分で弱めて0にする
const fade = (theta: number): number => {
  const ratio = theta / REACH;
  if (ratio >= 1) return 0;
  return ratio < 0.5 ? 1 : 0.5 + 0.5 * Math.cos((ratio - 0.5) * 2 * Math.PI);
};

/**
 * 点質量の重力レンズ β = θ − 1/θ の、1/θ の項。中心から theta に見えるものは、
 * 本当はこの長さだけ中心に寄った所にある（中心を越えれば反対側）
 */
export const bendAt = (theta: number): number => fade(theta) / theta;

/** アインシュタイン半径は質量の平方根で大きくなる */
export const radiusOf = ({
  base,
  mass,
  limit,
}: {
  base: number;
  mass: number;
  limit: number;
}): number => Math.min(Math.sqrt(base * (base + mass * 0.22)), limit);

/** 壁で跳ね返す。body は中心の位置、radius は壁に当たる半径 */
export const bounce = (body: Body, radius: number, arena: Box): Body => {
  const along = (
    at: number,
    speed: number,
    length: number,
  ): readonly [number, number] => {
    // 壁より穴が大きいときは、真ん中に置く
    const far = Math.max(length - radius, length / 2);
    const near = Math.min(radius, length / 2);
    if (at < near) return [near, Math.abs(speed) * 0.8];
    if (at > far) return [far, -Math.abs(speed) * 0.8];
    return [at, speed];
  };
  const [x, vx] = along(body.x, body.vx, arena.width);
  const [y, vy] = along(body.y, body.vy, arena.height);
  return { x, y, vx, vy };
};

/** 放ったあと、誰かが触るまでの漂い。横と縦の周期をずらし、同じ所をなぞらせない */
export const drift = (
  seconds: number,
  arena: Box,
): { vx: number; vy: number } => ({
  vx: -Math.cos(seconds * 0.3) * arena.width * 0.06,
  vy: -Math.cos(seconds * 0.7) * arena.height * 0.12,
});

/** 投げたあとの惰性。少しずつ遅くなる */
export const coast = (body: Body, dt: number): Body => {
  const keep = Math.exp(-0.35 * dt);
  const vx = body.vx * keep;
  const vy = body.vy * keep;
  return { x: body.x + vx * dt, y: body.y + vy * dt, vx, vy };
};

/** 落ちはじめの速さ。穴のまわりを回る向きに出し、回りながら落ちるようにする */
export const orbit = (at: Point, hole: Hole): Body => {
  const dx = hole.x - at.x;
  const dy = hole.y - at.y;
  const speed = (hole.radius * 1.5) / (Math.hypot(dx, dy) + 1);
  return { ...at, vx: -dy * speed, vy: dx * speed };
};

const STEPS = 3;

/** 穴へ落ちる1コマ。わずかな抵抗で勢いを失い、回りながら近づく */
export const fall = (body: Body, hole: Hole, dt: number): Body => {
  const step = dt / STEPS;
  let { x, y, vx, vy } = body;
  // 中心の近くは引く力が急に変わるので、1コマを刻む
  for (let i = 0; i < STEPS; i += 1) {
    const dx = hole.x - x;
    const dy = hole.y - y;
    const distance = Math.hypot(dx, dy) + 1;
    const pull =
      (hole.radius ** 3 * 3.2) / (distance ** 2 + hole.radius ** 2 * 0.05);
    vx = vx * (1 - 1.1 * step) + (dx / distance) * pull * step;
    vy = vy * (1 - 1.1 * step) + (dy / distance) * pull * step;
    x += vx * step;
    y += vy * step;
  }
  return { x, y, vx, vy };
};

/**
 * 蒸発の途中で残っている質量の割合。progress は 0 から 1。
 * ホーキング放射は軽い穴ほど強く、質量の3乗が時間に比例して減る。はじめはゆっくり、最後は一気に消える
 */
export const massLeft = (progress: number): number =>
  Math.cbrt(Math.max(0, 1 - progress));

/** 質量の share（0 から 1）だけ減るのは、蒸発のどこか。massLeft の逆 */
export const progressWhenLost = (share: number): number => 1 - (1 - share) ** 3;
