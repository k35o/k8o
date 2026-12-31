import { Badge } from '@k8ordo/ui';
import type { FC } from 'react';

import type { BrowserSupportFeature } from '@/features/browser-support/interface/queries';

import { BrowserFamilyList } from './browser-family-list';
import { STATUS_META } from './status-meta';

import styles from './browser-support-status-view.module.css';

export const BrowserSupportStatusView: FC<{
  feature: BrowserSupportFeature | null;
}> = ({ feature }) => {
  if (feature === null) {
    return null;
  }

  const meta = STATUS_META[feature.status];
  const year =
    feature.baselineDate === null ? null : feature.baselineDate.slice(0, 4);

  return (
    <div className={styles.root}>
      <div className={styles.summary}>
        <Badge size="sm" label={meta.longLabel} tone={meta.tone} />
        <span className={styles.name}>{feature.name}</span>
        {year !== null && <span className={styles.year}>{year}年〜</span>}
      </div>
      <BrowserFamilyList support={feature.support} />
    </div>
  );
};
