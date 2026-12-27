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
    {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari は list-style を消して flex にした ul からリストの意味を外すので、role で戻す */}
    <ul className={styles.list} role="list">
      {blogs.map((blog) => (
        <li key={blog.id}>
          <BlogCard {...blog} />
        </li>
      ))}
    </ul>
  </section>
);
