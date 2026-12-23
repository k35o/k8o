import type { BaselineDataset, BaselineFeature } from '@repo/baseline/model';

import { daysBefore } from '../../../shared/time/days-before.ts';
import { toTimestamp } from '../../../shared/time/to-timestamp.ts';
import {
  findActiveDataset,
  findRecentFeatureChanges,
} from '../infrastructure/browser-support-repository.ts';
import type {
  ActiveDatasetMeta,
  BrowserSupportFeatureChange,
} from '../infrastructure/browser-support-repository.ts';
import {
  RECENT_CHANGES_LIMIT,
  RECENT_CHANGES_DAYS,
  selectFeatureStatus,
  selectFeedFeatures,
} from './baseline-select.ts';
import type { FeedFeature } from './baseline-select.ts';

type BrowserSupportSnapshot = {
  dataset: ActiveDatasetMeta | null;
  features: FeedFeature[];
  recentChanges: BrowserSupportFeatureChange[];
  // 機能を選んだ時刻。CDN に置かれた応答を読む側も、この時刻を基準に新しさを数える
  generatedAt: string;
};

const findRecentChanges = (
  now: Temporal.Instant,
): Promise<BrowserSupportFeatureChange[]> =>
  findRecentFeatureChanges(
    toTimestamp(daysBefore(now, RECENT_CHANGES_DAYS)),
    RECENT_CHANGES_LIMIT,
  );

export const getBrowserSupportRecentChanges = async (
  now: Temporal.Instant,
): Promise<{ recentChanges: BrowserSupportFeatureChange[] }> => ({
  recentChanges: await findRecentChanges(now),
});

export const getBrowserSupportSnapshot = async (
  now: Temporal.Instant,
): Promise<BrowserSupportSnapshot> => {
  const [active, recentChanges] = await Promise.all([
    findActiveDataset(),
    findRecentChanges(now),
  ]);
  const generatedAt = toTimestamp(now);
  if (active === null) {
    return { dataset: null, features: [], recentChanges, generatedAt };
  }
  return {
    dataset: {
      upstreamVersion: active.upstreamVersion,
      ingestedAt: active.ingestedAt,
    },
    features: selectFeedFeatures(active.dataset, now),
    recentChanges,
    generatedAt,
  };
};

// main のビルドは記事ごとに機能を引くので、データセットを 1 回だけ読んで引く関数を返す
export const loadFeatureStatusLookup = async (): Promise<
  (featureId: string) => BaselineFeature | null
> => {
  const active = await findActiveDataset();
  return (featureId) =>
    active === null ? null : selectFeatureStatus(active.dataset, featureId);
};

type ActiveMinVersions = Pick<
  BaselineDataset,
  'upstreamVersion' | 'minVersions'
>;

export const getActiveMinVersions =
  async (): Promise<ActiveMinVersions | null> => {
    const active = await findActiveDataset();
    return active === null
      ? null
      : {
          upstreamVersion: active.upstreamVersion,
          minVersions: active.dataset.minVersions,
        };
  };

export const findFeatureStatus = async (
  featureId: string,
): Promise<BaselineFeature | null> =>
  (await loadFeatureStatusLookup())(featureId);
