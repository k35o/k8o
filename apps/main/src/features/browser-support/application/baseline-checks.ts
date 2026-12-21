import { compareVersions } from '@repo/baseline/compare-versions';
import type { BrowserMinVersions } from '@repo/baseline/core-browsers';
import type { BaselineFeature } from '@repo/baseline/model';

import { isProbeId } from './baseline-support';
import type { ProbeId } from './baseline-support';

export type BaselineChecks = {
  probeIds: ProbeId[];
  recommendedVersions: BrowserMinVersions;
};

export const selectBaselineChecks = (
  featureIds: readonly string[],
  findFeature: (featureId: string) => BaselineFeature | null,
): BaselineChecks => {
  const probeIds: ProbeId[] = [];
  const recommendedVersions: BrowserMinVersions = {};
  for (const featureId of new Set(featureIds)) {
    const feature = findFeature(featureId);
    if (feature?.status !== 'newly' || !isProbeId(featureId)) {
      continue;
    }
    probeIds.push(featureId);
    for (const { browser, version } of feature.support) {
      const current = recommendedVersions[browser];
      if (current === undefined || compareVersions(version, current) > 0) {
        recommendedVersions[browser] = version;
      }
    }
  }
  return { probeIds, recommendedVersions };
};
