import { compareVersions } from '@repo/baseline/compare-versions';
import type { BrowserMinVersions } from '@repo/baseline/core-browsers';
import type {
  BaselineBrowserSupport,
  BaselineFeature,
} from '@repo/baseline/model';

import { isProbeId } from './baseline-support';
import type { ProbeId } from './baseline-support';

export type BaselineCheckFeature = {
  featureId: ProbeId;
  name: string;
  support: Array<Pick<BaselineBrowserSupport, 'browser' | 'version'>>;
};

export type BaselineChecks = {
  features: BaselineCheckFeature[];
  recommendedVersions: BrowserMinVersions;
};

/** 渡した機能がすべて使えるようになる版を、ブラウザごとに返す */
export const minVersionsFor = (
  features: readonly BaselineCheckFeature[],
): BrowserMinVersions => {
  const minVersions: BrowserMinVersions = {};
  for (const { browser, version } of features.flatMap((f) => f.support)) {
    const current = minVersions[browser];
    if (current === undefined || compareVersions(version, current) > 0) {
      minVersions[browser] = version;
    }
  }
  return minVersions;
};

export const selectBaselineChecks = (
  featureIds: readonly string[],
  findFeature: (featureId: string) => BaselineFeature | null,
): BaselineChecks => {
  const features: BaselineCheckFeature[] = [];
  for (const featureId of new Set(featureIds)) {
    const feature = findFeature(featureId);
    if (feature?.status !== 'newly' || !isProbeId(featureId)) {
      continue;
    }
    features.push({
      featureId,
      name: feature.name,
      support: feature.support.map(({ browser, version }) => ({
        browser,
        version,
      })),
    });
  }
  return { features, recommendedVersions: minVersionsFor(features) };
};
