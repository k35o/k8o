import type { Relation } from '@repo/spin-sense';
import type { FC } from 'react';

import styles from './relation-mark.module.css';

const PATHS = {
  same: 'M5 9h14M5 15h14',
  opposite: 'M6 6l12 12M18 6 6 18',
} as const satisfies Record<Relation, string>;

/** = と × の印。文字だとフォントの余白のぶん丸の中心からずれるので、図形で描く */
export const RelationMark: FC<{ relation: Relation }> = ({ relation }) => (
  <svg
    aria-hidden="true"
    className={styles.root}
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeWidth="3.2"
    viewBox="0 0 24 24"
  >
    <path d={PATHS[relation]} />
  </svg>
);
