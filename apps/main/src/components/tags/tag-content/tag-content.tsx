import { href } from '@k8ordo/framework';
import { Breadcrumb, Heading, Stack } from '@k8ordo/ui';
import { TagIcon } from '@k8ordo/ui/icons';
import { useId } from 'react';
import type { ComponentProps, FC } from 'react';

import { BlogCard } from '@/components/blog/blog-card/blog-card';
import { toBlogCard } from '@/components/blog/blog-card/to-blog-card';
import type { BlogSummary } from '@/features/blog/interface/queries';
import { TalkCard } from '@/features/talks/ui/talk-card/talk-card';

import { TagChips } from '../tag-chips/tag-chips';

import styles from './tag-content.module.css';

type Talk = Omit<ComponentProps<typeof TalkCard>, 'headingType'> & {
  id: number;
};

const describeCounts = (blogCount: number, talkCount: number): string => {
  const counts = [
    ...(blogCount > 0 ? [`ブログ${blogCount.toString()}件`] : []),
    ...(talkCount > 0 ? [`トーク${talkCount.toString()}件`] : []),
  ];
  return counts.length === 0
    ? 'このタグの付いたコンテンツはまだありません'
    : counts.join('・');
};

export const TagContent: FC<{
  id: number;
  name: string;
  blogs: readonly BlogSummary[];
  talks: readonly Talk[];
  relatedTags: ReadonlyArray<{ id: number; name: string }>;
}> = ({ id, name, blogs, talks, relatedTags }) => {
  const relatedLabelId = useId();

  return (
    <div className={styles.root}>
      <Stack gap="xl">
        <Stack gap="md">
          <Breadcrumb.List size="sm">
            <Breadcrumb.Item>
              <Breadcrumb.Link href={href('/tags')}>タグ置き場</Breadcrumb.Link>
            </Breadcrumb.Item>
            <Breadcrumb.Separator />
            <Breadcrumb.Item>
              <Breadcrumb.Link current href={href('/tags/:id', { id })}>
                {name}
              </Breadcrumb.Link>
            </Breadcrumb.Item>
          </Breadcrumb.List>
          <Stack gap="sm">
            <Heading level="h2">
              <span className={styles.title}>
                <span className={styles.titleIcon}>
                  <TagIcon />
                </span>
                {name}
              </span>
            </Heading>
            <p className={styles.counts}>
              {describeCounts(blogs.length, talks.length)}
            </p>
          </Stack>
          {relatedTags.length > 0 && (
            <nav aria-labelledby={relatedLabelId} className={styles.related}>
              <p className={styles.relatedLabel} id={relatedLabelId}>
                一緒に付いているタグ
              </p>
              <TagChips tags={relatedTags} />
            </nav>
          )}
        </Stack>
        {talks.length > 0 && (
          <section className={styles.section}>
            <Heading level="h3">Talks</Heading>
            <Stack gap="md">
              {talks.map((talk) => (
                <TalkCard headingType="h4" key={talk.id} {...talk} />
              ))}
            </Stack>
          </section>
        )}
        {blogs.length > 0 && (
          <section className={styles.section}>
            <Heading level="h3">Blog</Heading>
            <Stack gap="md">
              {blogs.map((blog) => (
                <BlogCard key={blog.id} {...toBlogCard(blog)} />
              ))}
            </Stack>
          </section>
        )}
      </Stack>
    </div>
  );
};
