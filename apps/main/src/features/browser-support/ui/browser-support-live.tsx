'use client';

import { Anchor, Stack } from '@k8ordo/ui';
import { dateInJapan, formatDate } from '@repo/date';
import type { FC } from 'react';

import { BrowserOnly } from '@/components/site/browser-only/browser-only';
import {
  ErrorBoundary,
  SectionBoundary,
} from '@/components/site/error-boundary/error-boundary';
import type { BrowserSupportSnapshot } from '@/features/browser-support/interface/queries';
import { useLiveSnapshot } from '@/shared/api/live-snapshot';
import { publicApi, readOrNull } from '@/shared/api/public-api';

import { BrowserSupportFeatureList } from './browser-support-feature-list';
import type { FeatureArticle } from './browser-support-feature-list';
import { BrowserSupportRecentChanges } from './browser-support-recent-changes';
import { BrowserSupportFeatureListSkeleton } from './skeleton';

import styles from './browser-support-live.module.css';

const loadSnapshot = (): Promise<BrowserSupportSnapshot | null> =>
  readOrNull(publicApi.public['browser-support'].$get());

export const BrowserSupportLive: FC<{
  snapshot: BrowserSupportSnapshot;
  blogMap: Record<string, FeatureArticle>;
}> = ({ snapshot, blogMap }) => {
  const { dataset, features, recentChanges, generatedAt } = useLiveSnapshot(
    'browser-support',
    loadSnapshot,
    snapshot,
  );

  if (dataset === null) {
    return (
      <p className={styles.syncing}>
        データを同期しています。しばらくしてから再度アクセスしてください。
      </p>
    );
  }

  const latestYear = features[0]?.resolvedDate.slice(0, 4) ?? '';

  return (
    <Stack gap="lg">
      <ErrorBoundary>
        <BrowserSupportRecentChanges changes={recentChanges} />
      </ErrorBoundary>
      {/* HTML は URL の値を知らずに描くので、一覧は骨組みを置いてブラウザでだけ描く。
          既定の値で描くと、URL の値で開いたときに全件が一度出る */}
      <SectionBoundary>
        <BrowserOnly fallback={<BrowserSupportFeatureListSkeleton />}>
          <BrowserSupportFeatureList
            blogMap={blogMap}
            currentYear={latestYear}
            features={features}
            generatedAt={generatedAt}
          />
        </BrowserOnly>
      </SectionBoundary>
      {/* データ基準の常時表示は鮮度の計器を兼ねる: 更新が止まればここの日付が
          古くなり、通知系が全滅していても見れば分かる。 */}
      <p className={styles.source}>
        Source:{' '}
        <Anchor
          href="https://github.com/web-platform-dx/web-features"
          openInNewTab
        >
          web-features
        </Anchor>{' '}
        v{dataset.upstreamVersion}（
        {formatDate(dateInJapan(dataset.ingestedAt))} 取得）
      </p>
    </Stack>
  );
};
