import { href } from '@k8ordo/framework';
import type { FC, ReactNode } from 'react';

import { ContentCard } from '@/features/blog/ui/content-card/content-card';

import { BlogTitleTransition } from '../blog-title-transition/blog-title-transition';

import styles from './blog-card.module.css';

type BlogCardProps = {
  slug: string;
  tags: string[];
  title: string;
  description: string | null;
  cover: ReactNode;
  publishedOn: string;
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
