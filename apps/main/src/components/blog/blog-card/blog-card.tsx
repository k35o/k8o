import { href } from '@k8ordo/framework';
import type { FC } from 'react';

import { ContentCard } from '@/components/site/content-card/content-card';

import { BlogTitleTransition } from '../blog-title-transition/blog-title-transition';

import styles from './blog-card.module.css';

type BlogCardProps = {
  slug: string;
  tags: string[];
  title: string;
  description: string | null;
  publishedOn: string;
  updatedOn: string;
  readingTime?: number;
};

export const BlogCard: FC<BlogCardProps> = ({ slug, title, ...props }) => (
  <ContentCard
    {...props}
    headingType="h4"
    href={href('/blog/:slug', { slug })}
    title={
      <BlogTitleTransition slug={slug}>
        <span className={styles.title}>{title}</span>
      </BlogTitleTransition>
    }
  />
);
