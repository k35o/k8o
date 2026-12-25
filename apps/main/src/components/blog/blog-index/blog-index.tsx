import type { FC } from 'react';

import { SectionBoundary } from '@/components/site/error-boundary/error-boundary';
import type { BlogSummary } from '@/features/blog/interface/queries';

import { toBlogCard } from '../blog-card/to-blog-card';
import { BlogHeader } from '../blog-header/blog-header';
import { BlogListContent } from '../blog-list-content/blog-list-content';

import styles from './blog-index.module.css';

export const BlogIndex: FC<{ blogs: readonly BlogSummary[] }> = ({ blogs }) => (
  <div className={styles.root}>
    <BlogHeader />
    <SectionBoundary>
      <BlogListContent blogs={blogs.map((blog) => toBlogCard(blog))} />
    </SectionBoundary>
  </div>
);
