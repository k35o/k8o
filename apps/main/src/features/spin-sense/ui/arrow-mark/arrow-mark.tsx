import type { Arrow } from '@repo/spin-sense';
import type { FC } from 'react';

import styles from './arrow-mark.module.css';

const PATHS = {
  up: 'M12 21V4M4.5 11.5 12 4l7.5 7.5',
  down: 'M12 3v17M4.5 12.5 12 20l7.5-7.5',
} as const satisfies Record<Arrow, string>;

/** ↑と↓の印。大きさは囲む要素の文字の大きさに合わせる */
export const ArrowMark: FC<{ arrow: Arrow }> = ({ arrow }) => (
  <svg
    aria-hidden="true"
    className={styles.root}
    data-arrow={arrow}
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="3.6"
    viewBox="0 0 24 24"
  >
    <path d={PATHS[arrow]} />
  </svg>
);
