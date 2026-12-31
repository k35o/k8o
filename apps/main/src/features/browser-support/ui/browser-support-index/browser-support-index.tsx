import { Heading, Stack } from '@k8ordo/ui';
import type { FC } from 'react';

import {
  ErrorBoundary,
  SectionBoundary,
} from '@/components/site/error-boundary/error-boundary';
import type { BrowserSupportSnapshot } from '@/features/browser-support/interface/queries';

import type { FeatureArticle } from '../browser-support-feature-list';
import { BrowserSupportHelpDialog } from '../browser-support-help-dialog';
import { BrowserSupportLive } from '../browser-support-live';

import styles from './browser-support-index.module.css';

export const BrowserSupportIndex: FC<{
  snapshot: BrowserSupportSnapshot;
  blogMap: Record<string, FeatureArticle>;
}> = ({ snapshot, blogMap }) => (
  <div className={styles.root}>
    <Stack gap="lg">
      <div className={styles.titleRow}>
        <Heading level="h2">Browser Support</Heading>
        <ErrorBoundary>
          <BrowserSupportHelpDialog />
        </ErrorBoundary>
      </div>
      <SectionBoundary>
        <BrowserSupportLive blogMap={blogMap} snapshot={snapshot} />
      </SectionBoundary>
    </Stack>
  </div>
);
