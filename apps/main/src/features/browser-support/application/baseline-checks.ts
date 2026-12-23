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

export const selectBaselineChecks = (
  featureIds: readonly string[],
  findFeature: (featureId: string) => BaselineFeature | null,
): BaselineChecks => {
  const features: BaselineCheckFeature[] = [];
  const recommendedVersions: BrowserMinVersions = {};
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
    for (const { browser, version } of feature.support) {
      const current = recommendedVersions[browser];
      if (current === undefined || compareVersions(version, current) > 0) {
        recommendedVersions[browser] = version;
      }
    }
  }
  return { features, recommendedVersions };
};
