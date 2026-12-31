import { describe, expect, it } from 'vitest';

import { logoPaths, REST_POSE, swimPose } from './logo-shape';

describe('swimPose', () => {
  it('泳ぎの初めと終わりは、止まったロゴと同じ姿になる', () => {
    expect(swimPose(0)).toStrictEqual(REST_POSE);
    expect(swimPose(1)).toStrictEqual(REST_POSE);
    expect(swimPose(1.2)).toStrictEqual(REST_POSE);
  });

  it('動き出しと止まり際に、姿が急に変わらない', () => {
    const frame = 1 / 114;

    for (const progress of [frame, 1 - frame]) {
      const pose = swimPose(progress);
      expect(pose.squash).toBeLessThan(0.01);
      expect(pose.wave).toBeLessThan(0.01);
      expect(pose.lift).toBeLessThan(0.5);
    }
  });

  it('途中では傘が縮み、足がなびいて浮き上がる', () => {
    const pose = swimPose(0.2);

    expect(pose.squash).toBeGreaterThan(0);
    expect(pose.wave).toBeGreaterThan(0);
    expect(pose.lift).toBeGreaterThan(0);
  });
});

describe('logoPaths', () => {
  it('泳いでいるあいだも k は動かず、傘と足だけが変わる', () => {
    const rest = logoPaths(REST_POSE);
    const swimming = logoPaths(swimPose(0.3));

    expect(swimming.k).toStrictEqual(rest.k);
    expect(swimming.bell).not.toBe(rest.bell);
    expect(swimming.zero).not.toBe(rest.zero);
    expect(swimming.eight).not.toStrictEqual(rest.eight);
  });

  it('どの姿でも、数にならない座標を書かない', () => {
    for (const progress of [0, 0.1, 0.5, 0.9]) {
      const { k, eight, zero, bell, shade } = logoPaths(swimPose(progress));
      expect([...k, ...eight, zero, bell, shade].join('')).not.toMatch(
        /NaN|Infinity|undefined/u,
      );
    }
  });
});
