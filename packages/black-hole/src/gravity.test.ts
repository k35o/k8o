import { describe, expect, it } from 'vitest';

import {
  bendAt,
  bounce,
  coast,
  fall,
  massLeft,
  orbit,
  progressWhenLost,
  radiusOf,
} from './gravity.ts';

describe('bendAt', () => {
  describe('正常系', () => {
    it('アインシュタイン半径に見えるものは、真後ろ（中心）にある', () => {
      expect(bendAt(1)).toBe(1);
    });

    it('近いほど大きく曲がる', () => {
      expect(bendAt(0.5)).toBe(2);
    });
  });

  describe('エッジケース', () => {
    it('届く範囲の端では曲がらない', () => {
      expect(bendAt(2.999)).toBeCloseTo(0, 5);
      expect(bendAt(3)).toBe(0);
      expect(bendAt(4)).toBe(0);
    });
  });
});

describe('radiusOf', () => {
  describe('正常系', () => {
    it('飲み込むほど大きくなる', () => {
      expect(radiusOf({ base: 60, mass: 0, limit: 500 })).toBe(60);
      expect(radiusOf({ base: 100, mass: 1364, limit: 500 })).toBeCloseTo(
        200.02,
        1,
      );
    });
  });

  describe('エッジケース', () => {
    it('上限より大きくならない', () => {
      expect(radiusOf({ base: 60, mass: 100_000, limit: 200 })).toBe(200);
    });
  });
});

describe('bounce', () => {
  describe('正常系', () => {
    it('壁の中では、位置も速さも変えない', () => {
      const body = { x: 50, y: 50, vx: 10, vy: -10 };
      expect(bounce(body, 10, { width: 100, height: 100 })).toStrictEqual(body);
    });

    it('壁を越えたら、壁に戻して内向きに返す', () => {
      expect(
        bounce({ x: 96, y: 2, vx: 10, vy: -10 }, 10, {
          width: 100,
          height: 100,
        }),
      ).toStrictEqual({ x: 90, y: 10, vx: -8, vy: 8 });
    });
  });

  describe('エッジケース', () => {
    it('穴より狭い場所では、真ん中に置く', () => {
      const { x, y } = bounce({ x: 0, y: 40, vx: 0, vy: 0 }, 30, {
        width: 40,
        height: 100,
      });
      expect([x, y]).toStrictEqual([20, 40]);
    });
  });
});

describe('coast', () => {
  describe('正常系', () => {
    it('進みながら、少しずつ遅くなる', () => {
      const next = coast({ x: 0, y: 0, vx: 100, vy: 0 }, 1);
      expect(next.x).toBeGreaterThan(0);
      expect(next.vx).toBeGreaterThan(0);
      expect(next.vx).toBeLessThan(100);
    });
  });
});

describe('fall', () => {
  const hole = { x: 0, y: 0, radius: 72 };

  describe('正常系', () => {
    it('回りはじめた文字は、いつか必ず影の中へ落ちる', () => {
      for (const start of [
        { x: 72, y: 0 },
        { x: -40, y: 55 },
        { x: 3, y: -74 },
      ]) {
        let body = orbit(start, hole);
        let nearest = Infinity;
        for (let frame = 0; frame < 60 * 9; frame += 1) {
          body = fall(body, hole, 1 / 60);
          nearest = Math.min(nearest, Math.hypot(body.x, body.y));
        }
        expect(nearest).toBeLessThan(72 * 0.4);
      }
    });
  });

  describe('エッジケース', () => {
    it('中心に重なっても、位置が数でなくならない', () => {
      const body = fall({ x: 0, y: 0, vx: 0, vy: 0 }, hole, 0.05);
      expect(Number.isFinite(body.x) && Number.isFinite(body.y)).toBe(true);
    });
  });
});

describe('massLeft', () => {
  describe('正常系', () => {
    it('はじめはゆっくり、最後に一気に減る', () => {
      expect(massLeft(0)).toBe(1);
      expect(massLeft(0.875)).toBe(0.5);
      expect(massLeft(1)).toBe(0);
    });

    it('progressWhenLost と互いに逆になる', () => {
      expect(progressWhenLost(0.5)).toBe(0.875);
    });
  });

  describe('エッジケース', () => {
    it('終わりを過ぎても負にならない', () => {
      expect(massLeft(1.2)).toBe(0);
    });
  });
});
