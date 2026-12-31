import { describe, expect, it } from 'vitest';

import { bendAt } from './gravity.ts';
import { paintDisc, paintRing, RINGS } from './lens-map.ts';
import type { Ring } from './lens-map.ts';

const SIZE = 200;

// 地図の (x, y) に書いた横のずれを、feDisplacementMap と同じ式で読み戻す
const shiftAt = (ring: Ring, x: number, y: number): number => {
  const pixels = paintRing(ring, SIZE);
  const cell = (at: number): number =>
    Math.floor(((at / ring.outer + 1) / 2) * SIZE);
  const red = pixels[(cell(y) * SIZE + cell(x)) * 4] ?? Number.NaN;
  return 2 * ring.most * (red / 255 - 0.5);
};

describe('paintRing', () => {
  describe('正常系', () => {
    it('右に見えるものを、左（中心の側）から持ってくる', () => {
      const ring = { outer: 1.3, inner: 0.9, most: 1 / 0.9 };
      expect(shiftAt(ring, 1, 0)).toBeCloseTo(-1, 1);
      expect(shiftAt(ring, -1, 0)).toBeCloseTo(1, 1);
      expect(shiftAt(ring, 0, 1)).toBeCloseTo(0, 1);
    });

    it('受け持つ範囲の外と内は透明にして、ほかの帯の絵と二重に見せない', () => {
      const pixels = paintRing({ outer: 3, inner: 1.9, most: 1 / 1.9 }, SIZE);
      const alphaAt = (column: number): number | undefined =>
        pixels[(100 * SIZE + column) * 4 + 3];
      expect(alphaAt(0)).toBe(255);
      expect(alphaAt(30)).toBe(255);
      expect(alphaAt(50)).toBe(0);
      expect(pixels[3]).toBe(0);
    });
  });
});

describe('paintDisc', () => {
  describe('正常系', () => {
    it('レンズの届く円だけを塗り、縁は外側の帯より内に収める', () => {
      const pixels = paintDisc(SIZE);
      const alphaAt = (row: number, column: number): number | undefined =>
        pixels[(row * SIZE + column) * 4 + 3];
      expect(alphaAt(100, 100)).toBe(255);
      expect(alphaAt(100, 0)).toBe(0);
      expect(alphaAt(100, 4)).toBe(255);
      expect(alphaAt(0, 0)).toBe(0);
    });
  });
});

describe('RINGS', () => {
  describe('正常系', () => {
    it('どの帯も、受け持つ範囲のずれを切り捨てずに書ける', () => {
      expect(RINGS.map(({ outer }) => outer)).toStrictEqual([
        3, 1.9, 1.3, 0.9, 0.65,
      ]);
      expect(RINGS.map(({ inner }) => inner)).toStrictEqual([
        1.9, 1.3, 0.9, 0.65, 0.45,
      ]);
      for (const { inner, most } of RINGS) {
        expect(bendAt(inner)).toBeLessThanOrEqual(most);
      }
    });
  });
});
