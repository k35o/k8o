import { href } from '@k8ordo/framework';
import { Heading } from '@k8ordo/ui';
import type { FC, ReactNode } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';

import { RssFeedLink } from '../rss-feed-link/rss-feed-link';

import styles from './blog-header.module.css';

export const BlogHeader: FC<{ children?: ReactNode }> = ({ children }) => (
  <div className={styles.root}>
    <a className={styles.titleLink} href={href('/blog')}>
      <Heading level="h2">Blog</Heading>
    </a>
    <div className={styles.actions}>
      {children}
      <ErrorBoundary>
        <RssFeedLink />
      </ErrorBoundary>
    </div>
  </div>
);
