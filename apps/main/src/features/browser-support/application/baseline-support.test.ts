import { afterEach, describe, expect, it, vi } from 'vitest';

import floorData from '../infrastructure/browser-min-versions.json';
import { BASELINE_PROBES, supportsBaseline } from './baseline-support';

const stubBrowser = ({
  globalPrivacyControl = true,
  borderArea = true,
}: {
  globalPrivacyControl?: boolean;
  borderArea?: boolean;
} = {}): void => {
  vi.stubGlobal('Navigator', {
    prototype: globalPrivacyControl ? { globalPrivacyControl: false } : {},
  });
  vi.stubGlobal('CSS', {
    supports: (property: string, value: string) =>
      borderArea && property === 'background-clip' && value === 'border-area',
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('supportsBaseline', () => {
  describe('正常系', () => {
    it('検出する機能がすべて揃えば対応とする', () => {
      stubBrowser();
      expect(supportsBaseline()).toBe(true);
    });
  });

  describe('異常系', () => {
    it('globalPrivacyControl が無ければ（Chrome と Edge の 158、Safari 27.2 など）非対応とする', () => {
      stubBrowser({ globalPrivacyControl: false });
      expect(supportsBaseline()).toBe(false);
    });

    it('background-clip: border-area が無ければ（Firefox 161 など）非対応とする', () => {
      stubBrowser({ borderArea: false });
      expect(supportsBaseline()).toBe(false);
    });
  });
});

describe('BASELINE_PROBES', () => {
  const probeIds = Object.keys(BASELINE_PROBES);

  describe('正常系', () => {
    it('どのブラウザにも、最低版を決めている機能の検出がある', () => {
      const uncovered = Object.entries(floorData.floorFeatures).filter(
        ([, features]) =>
          !Object.keys(features).some((id) => probeIds.includes(id)),
      );
      expect(
        uncovered,
        '最低版が上がりました。各ブラウザの候補からページで検出できる機能を 1 つ選び、baseline-support.ts の BASELINE_PROBES に足してください',
      ).toEqual([]);
    });

    it('どのブラウザの最低版も決めていない検出は残さない', () => {
      const deciding = new Set(
        Object.values(floorData.floorFeatures).flatMap((features) =>
          Object.keys(features),
        ),
      );
      expect(
        probeIds.filter((id) => !deciding.has(id)),
        '最低版を決めなくなった機能です。baseline-support.ts の BASELINE_PROBES から外してください',
      ).toEqual([]);
    });
  });
});
