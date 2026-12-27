import { Heading } from '@k8ordo/ui';
import type { FC } from 'react';

import { BlogCard } from '../blog-card/blog-card';
import type { BlogCardItem } from '../blog-card/to-blog-card';

import styles from './year-section.module.css';

type Props = {
  year: number;
  blogs: readonly BlogCardItem[];
};

export const YearSection: FC<Props> = ({ year, blogs }) => (
  <section className={styles.root}>
    <Heading level="h3">{year}年</Heading>
    <ul className={styles.list}>
      {blogs.map((blog) => (
        <li key={blog.id}>
          <BlogCard {...blog} />
        </li>
      ))}
    </ul>
  </section>
);
