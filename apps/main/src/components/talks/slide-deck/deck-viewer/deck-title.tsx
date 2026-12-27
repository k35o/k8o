'use client';

import { href } from '@k8ordo/framework';
import { IconButton } from '@k8ordo/ui';
import { XIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import styles from './deck-title.module.css';

export const DeckTitle: FC<{ title: string }> = ({ title }) => (
  <div className={styles.root}>
    <IconButton href={href('/talks')} label="Talks一覧へ戻る">
      <XIcon />
    </IconButton>
    <h2 className={styles.title}>{title}</h2>
  </div>
);
