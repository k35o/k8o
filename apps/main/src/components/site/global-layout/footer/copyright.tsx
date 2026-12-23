'use client';

import { dateInJapan } from '@repo/date';
import { use } from 'react';
import type { ReactNode } from 'react';
import { browser } from 'react-dom';

import styles from './copyright.module.css';

const currentYear = (): number => dateInJapan(Temporal.Now.instant()).year;

export function Copyright(): ReactNode {
  use(browser('ビルドの年で固めず、見ている時点の年を出す'));

  return (
    <p className={styles.root}>
      ©︎ 2024〜{currentYear()} k8o. All Rights Reserved.
    </p>
  );
}
