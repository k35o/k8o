'use client';

import { IconButton } from '@k8ordo/ui';
import { RssIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import { QiitaIcon } from '@/components/site/brand-icons/qiita-icon';

import styles from './external-blog.module.css';

export const ExternalBlog: FC = () => (
  <div className={styles.root}>
    <IconButton
      color="base"
      href="https://qiita.com/k8o"
      label="Qiitaのアカウント"
      rel="noopener noreferrer"
      target="_blank"
      variant="solid"
    >
      <QiitaIcon />
    </IconButton>
    <IconButton
      color="base"
      href="/blog/feed"
      label="RSSフィード"
      rel="noopener noreferrer"
      target="_blank"
      variant="solid"
    >
      <RssIcon />
    </IconButton>
  </div>
);
