import { href } from '@k8ordo/framework';
import { Card, Grid, Heading, Stack } from '@k8ordo/ui';
import { CalendarIcon } from '@k8ordo/ui/icons';
import { dateInJapan, formatDate } from '@repo/date';
import type { FC } from 'react';

import type { RelatedBlog } from '@/features/blog/interface/queries';

import { BlogTitleTransition } from '../../blog-title-transition/blog-title-transition';

import styles from './recommend.module.css';

type RecommendProps = {
  blogs: RelatedBlog[];
};

export const Recommend: FC<RecommendProps> = ({ blogs }) => {
  if (blogs.length === 0) {
    return null;
  }

  return (
    <Stack gap="md">
      <Heading level="h3">関連記事</Heading>
      <Grid cols="auto-fit" gap="md" minItemSize={80}>
        {blogs.map((blog) => (
          <Card interactive key={blog.id}>
            <a
              className={styles.link}
              href={href('/blog/:slug', { slug: blog.slug })}
            >
              <div className={styles.card}>
                <Heading level="h4" lineClamp={2}>
                  <BlogTitleTransition slug={blog.slug}>
                    <span className={styles.title}>{blog.title}</span>
                  </BlogTitleTransition>
                </Heading>
                {blog.description !== null && (
                  <p className={styles.description}>{blog.description}</p>
                )}
                <p className={styles.date}>
                  <CalendarIcon size="sm" />
                  <span>
                    公開:{' '}
                    {formatDate(dateInJapan(blog.createdAt), 'yyyy年M月d日')}
                  </span>
                </p>
              </div>
            </a>
          </Card>
        ))}
      </Grid>
    </Stack>
  );
};
