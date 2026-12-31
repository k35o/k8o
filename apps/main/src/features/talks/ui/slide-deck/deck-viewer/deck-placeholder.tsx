'use client';

import type { FC } from 'react';

import { DeckTitle } from './deck-title';

import styles from './deck-viewer.module.css';

// デッキを描くまでのあいだに出す枠。DeckViewer と同じ所に題と戻るリンクを置き、入れ替わっても動かさない
export const DeckPlaceholder: FC<{ title: string }> = ({ title }) => (
  <div className={styles.root}>
    <header className={styles.header}>
      <DeckTitle title={title} />
    </header>
  </div>
);
