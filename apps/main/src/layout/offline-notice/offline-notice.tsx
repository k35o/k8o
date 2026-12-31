'use client';

import { useOnline } from '@k8ordo/effects';
import { Alert } from '@k8ordo/ui';
import type { FC } from 'react';

import styles from './offline-notice.module.css';

export const OfflineNotice: FC = () => {
  if (useOnline()) {
    return null;
  }

  return (
    <div className={styles.root}>
      <Alert
        message="オフラインです。送信した内容は接続が回復すると自動的に送り直します。"
        tone="warning"
      />
    </div>
  );
};
