'use client';

import { useResource } from '@k8ordo/effects';
import { Suspense } from 'react';
import type { FC } from 'react';

import { readingSummaries } from './reading-summary-source';

import styles from './reading-summary.module.css';

const Summary: FC<{ articleId: number }> = ({ articleId }) => {
  const summary = useResource(readingSummaries, 'all')?.get(articleId);
  return summary !== undefined && <p className={styles.summary}>{summary}</p>;
};

/**
 * 記事の要約を 3 行まで出す。要約は一覧と別に読み、届くまでは同じ高さの骨組みを置く。要約の無い
 * 記事と、読めなかったときは何も出さない
 */
export const ReadingSummary: FC<{ articleId: number }> = ({ articleId }) => (
  <Suspense fallback={<div aria-hidden className={styles.skeleton} />}>
    <Summary articleId={articleId} />
  </Suspense>
);
