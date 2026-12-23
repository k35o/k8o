import type { BaselineFeature } from '@repo/baseline/model';
import { describe, expect, it } from 'vitest';

import { minVersionsFor, selectBaselineChecks } from './baseline-checks';

const feature = (
  featureId: string,
  status: BaselineFeature['status'],
  versions: { chrome: string; firefox: string; safari: string },
): BaselineFeature => ({
  featureId,
  name: featureId,
  status,
  baselineDate: '2026-01-01',
  resolvedDate: '2026-01-01',
  support: [
    { browser: 'chrome', version: versions.chrome, date: '2026-01-01' },
    { browser: 'firefox', version: versions.firefox, date: '2026-01-01' },
    { browser: 'safari', version: versions.safari, date: '2026-01-01' },
  ],
});

const lookup =
  (features: BaselineFeature[]) =>
  (featureId: string): BaselineFeature | null =>
    features.find((f) => f.featureId === featureId) ?? null;

describe('selectBaselineChecks', () => {
  describe('正常系', () => {
    it('Baseline newly で試す関数がある機能を試す', () => {
      const checks = selectBaselineChecks(
        ['revert-rule'],
        lookup([
          feature('revert-rule', 'newly', {
            chrome: '148',
            firefox: '150',
            safari: '27',
          }),
        ]),
      );
      expect(checks.features).toStrictEqual([
        {
          featureId: 'revert-rule',
          name: 'revert-rule',
          support: [
            { browser: 'chrome', version: '148' },
            { browser: 'firefox', version: '150' },
            { browser: 'safari', version: '27' },
          ],
        },
      ]);
    });

    it('推奨版は、試す機能の対応版のうちブラウザごとに最も新しいものにする', () => {
      const checks = selectBaselineChecks(
        ['revert-rule', 'random-function'],
        lookup([
          feature('revert-rule', 'newly', {
            chrome: '148',
            firefox: '150',
            safari: '27',
          }),
          feature('random-function', 'newly', {
            chrome: '156',
            firefox: '149',
            safari: '27.3',
          }),
        ]),
      );
      expect(checks.recommendedVersions).toStrictEqual({
        chrome: '156',
        firefox: '150',
        safari: '27.3',
      });
    });

    it('同じ機能を複数の記事が紹介していても 1 回だけ試す', () => {
      const checks = selectBaselineChecks(
        ['revert-rule', 'revert-rule'],
        lookup([
          feature('revert-rule', 'newly', {
            chrome: '148',
            firefox: '150',
            safari: '27',
          }),
        ]),
      );
      expect(checks.features.map((f) => f.featureId)).toStrictEqual([
        'revert-rule',
      ]);
    });
  });

  describe('異常系', () => {
    it('Baseline widely に移った機能は試さない', () => {
      const checks = selectBaselineChecks(
        ['revert-rule'],
        lookup([
          feature('revert-rule', 'widely', {
            chrome: '148',
            firefox: '150',
            safari: '27',
          }),
        ]),
      );
      expect(checks).toStrictEqual({ features: [], recommendedVersions: {} });
    });

    it('Baseline に入っていない機能は試さない', () => {
      const checks = selectBaselineChecks(
        ['revert-rule'],
        lookup([
          feature('revert-rule', 'limited', {
            chrome: '148',
            firefox: '150',
            safari: '27',
          }),
        ]),
      );
      expect(checks).toStrictEqual({ features: [], recommendedVersions: {} });
    });

    it('試す関数が無い機能は、推奨版にも入れない', () => {
      const checks = selectBaselineChecks(
        ['zstd'],
        lookup([
          feature('zstd', 'newly', {
            chrome: '123',
            firefox: '126',
            safari: '26.3',
          }),
        ]),
      );
      expect(checks).toStrictEqual({ features: [], recommendedVersions: {} });
    });

    it('データに無い機能は試さない', () => {
      const checks = selectBaselineChecks(['revert-rule'], lookup([]));
      expect(checks).toStrictEqual({ features: [], recommendedVersions: {} });
    });
  });
});

describe('minVersionsFor', () => {
  it('機能ごとに違う版のうち、ブラウザごとに最も新しいものを返す', () => {
    expect(
      minVersionsFor([
        {
          featureId: 'temporal',
          name: 'Temporal',
          support: [
            { browser: 'chrome', version: '144' },
            { browser: 'safari', version: '27.3' },
          ],
        },
        {
          featureId: 'getallrecords',
          name: 'getAllRecords()',
          support: [
            { browser: 'chrome', version: '141' },
            { browser: 'safari', version: '27.10' },
          ],
        },
      ]),
    ).toStrictEqual({ chrome: '144', safari: '27.10' });
  });
});
