import { Heading } from '@k8ordo/ui';
import type { FC, ReactNode } from 'react';

import styles from './page-header.module.css';

export const PageHeader: FC<{ action?: ReactNode }> = ({ action }) => (
  <div className={styles.root}>
    <div className={styles.title}>
      <Heading level="h2">Spin Sense</Heading>
      {action}
    </div>
    <p>↑と↓のどちらが入るか、もう決まっているマスを1つ見つけるパズルです。</p>
  </div>
);
