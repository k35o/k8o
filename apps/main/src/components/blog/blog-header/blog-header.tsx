import { href } from '@k8ordo/framework';
import { Heading } from '@k8ordo/ui';
import type { FC } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';

import { WritingModeSwitcher } from '../blog-layout/writing-mode/writing-mode-switcher';
import { RssFeedLink } from '../rss-feed-link/rss-feed-link';

import styles from './blog-header.module.css';

export const BlogHeader: FC = () => (
  <div className={styles.root}>
    <a className={styles.titleLink} href={href('/blog')}>
      <Heading level="h2">Blog</Heading>
    </a>
    <div className={styles.actions}>
      <ErrorBoundary>
        <WritingModeSwitcher />
      </ErrorBoundary>
      <ErrorBoundary>
        <RssFeedLink />
      </ErrorBoundary>
    </div>
  </div>
);
