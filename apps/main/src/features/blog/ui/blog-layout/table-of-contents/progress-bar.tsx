import { useMemo } from 'react';
import type { FC } from 'react';

import { VisuallyHidden } from '@/components/site/visually-hidden/visually-hidden';
import type { HeadingTree } from '@/features/blog/interface/queries';

import { END_OF_CONTENT_ID } from '../constants';
import { calculateTocPercentage } from './calculate-toc-percentage';

import styles from './progress-bar.module.css';

export const ProgressBar: FC<{
  activeId: string;
  headingTree: HeadingTree;
  /** `sm` は輪だけを描き、数字を出さない */
  size?: 'md' | 'sm';
}> = ({ activeId, headingTree, size = 'md' }) => {
  const currentPercentage = useMemo(() => {
    if (activeId === END_OF_CONTENT_ID) {
      return 100;
    }
    return calculateTocPercentage(activeId, headingTree);
  }, [activeId, headingTree]);
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - currentPercentage / 100);

  return (
    <div className={styles.root} data-size={size}>
      <VisuallyHidden>読了率 {currentPercentage}%</VisuallyHidden>
      <svg aria-hidden="true" className={styles.ring} viewBox="0 0 32 32">
        <circle
          className={styles.track}
          cx="16"
          cy="16"
          fill="none"
          r={radius}
          strokeWidth="3"
        />
        <circle
          className={styles.progress}
          cx="16"
          cy="16"
          fill="none"
          r={radius}
          stroke="var(--color-primary-bg)"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeWidth="3"
        />
      </svg>
      {size === 'md' && (
        <div aria-hidden="true" className={styles.value}>
          {currentPercentage}
        </div>
      )}
    </div>
  );
};
