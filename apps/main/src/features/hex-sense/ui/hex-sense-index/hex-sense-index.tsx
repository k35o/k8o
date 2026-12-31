import type { FC } from 'react';

import { SectionBoundary } from '@/components/error-boundary/error-boundary';

import { HexSense } from '../hex-sense/hex-sense';

import styles from './hex-sense-index.module.css';

export const HexSenseIndex: FC = () => (
  <section aria-label="Hex Sense" className={styles.root}>
    <SectionBoundary>
      <HexSense />
    </SectionBoundary>
  </section>
);
