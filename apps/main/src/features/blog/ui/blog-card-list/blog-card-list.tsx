import type { FC } from 'react';

import { BlogCard } from '../blog-card/blog-card';
import type { BlogCardItem } from '../blog-card/to-blog-card';

import styles from './blog-card-list.module.css';

export const BlogCardList: FC<{ blogs: readonly BlogCardItem[] }> = ({
  blogs,
}) => (
  // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari は list-style を消して grid にした ul からリストの意味を外すので、role で戻す
  <ul className={styles.root} role="list">
    {blogs.map((blog) => (
      <li className={styles.item} key={blog.id}>
        <BlogCard
          cover={blog.cover}
          description={blog.description}
          publishedOn={blog.publishedOn}
          slug={blog.slug}
          tags={blog.tags}
          title={blog.title}
        />
      </li>
    ))}
  </ul>
);
