import { href } from '@k8ordo/framework';
import { Badge, Separator, Stack } from '@k8ordo/ui';
import { CalendarIcon, ClockIcon, TagIcon } from '@k8ordo/ui/icons';
import { dateInJapan, formatDate } from '@repo/date';
import type { FC, ReactNode } from 'react';

import {
  ErrorBoundary,
  SectionBoundary,
} from '@/components/site/error-boundary/error-boundary';
import type {
  BlogDetail,
  getBlogToc,
  RelatedBlog,
} from '@/features/blog/interface/queries';

import { BlogHeader } from '../blog-header/blog-header';
import { BlogTitleTransition } from '../blog-title-transition/blog-title-transition';
import { ArticleFrame } from './article-frame';
import { END_OF_CONTENT_ID } from './constants';
import { CopyMarkdownButton } from './copy-markdown-button';
import { Feedback } from './feedback/feedback';
import { Recommend } from './recommend/recommend';
import { SlideLinkButton } from './slide-link-button';
import { TableOfContentsSideRail } from './table-of-contents/side-rail';
import { TableOfContents } from './table-of-contents/table-of-contents';
import { ViewReporter } from './view-reporter/view-reporter';
import { WritingModeContent } from './writing-mode/writing-mode-content';
import { WritingModeSwitcher } from './writing-mode/writing-mode-switcher';

import frameStyles from './article-frame.module.css';
import styles from './blog-layout.module.css';

type BlogLayoutContentProps = {
  children: ReactNode;
  slug: string;
  blog: BlogDetail;
  headingTree: Awaited<ReturnType<typeof getBlogToc>>;
  recommendedBlogs: RelatedBlog[];
  readingTime: number;
};

export const BlogLayoutContent: FC<BlogLayoutContentProps> = ({
  blog,
  children,
  headingTree,
  readingTime,
  recommendedBlogs,
  slug,
}) => {
  const article = (
    <article className={styles.article}>
      <header className={styles.header}>
        <div className={styles.headerRow}>
          <div className={styles.meta}>
            <span
              className={styles.metaItem}
              data-superseded={blog.updatedAt !== blog.createdAt}
            >
              <span className={styles.metaIcon}>
                <CalendarIcon size="sm" />
              </span>
              公開: {formatDate(dateInJapan(blog.createdAt))}
            </span>
            {blog.updatedAt !== blog.createdAt && (
              <span className={styles.metaItem}>
                <span className={styles.metaIcon}>
                  <ClockIcon size="sm" />
                </span>
                更新: {formatDate(dateInJapan(blog.updatedAt))}
              </span>
            )}
            <span>約{readingTime}分で読めます</span>
          </div>
          <div className={styles.actions}>
            {blog.slidesHref !== null && (
              <ErrorBoundary>
                <SlideLinkButton href={blog.slidesHref} />
              </ErrorBoundary>
            )}
            <ErrorBoundary>
              <CopyMarkdownButton slug={slug} />
            </ErrorBoundary>
          </div>
        </div>
        <BlogTitleTransition slug={slug}>
          <h2 className={styles.title}>{blog.title}</h2>
        </BlogTitleTransition>
        {blog.description !== null && (
          <p className={styles.description}>{blog.description}</p>
        )}
        {blog.tags.length > 0 && (
          <div className={styles.tags}>
            <TagIcon size="sm" />
            {blog.tags.map((tag) => (
              <a
                className={styles.tag}
                href={href('/tags/:id', { id: tag.id })}
                key={tag.id}
              >
                <Badge label={tag.name} />
              </a>
            ))}
          </div>
        )}
      </header>
      <div className={styles.separator}>
        <Separator />
      </div>
      <SectionBoundary>{children}</SectionBoundary>
    </article>
  );
  const content = (
    <>
      <BlogHeader>
        <ErrorBoundary>
          <WritingModeSwitcher />
        </ErrorBoundary>
      </BlogHeader>
      <div className={styles.columns}>
        <ErrorBoundary>
          <ViewReporter slug={slug} />
        </ErrorBoundary>
        <div className={styles.main}>
          <ErrorBoundary fallback={article}>
            <WritingModeContent>{article}</WritingModeContent>
          </ErrorBoundary>
          <Stack gap="xl" id={END_OF_CONTENT_ID}>
            <ErrorBoundary>
              <section className={styles.feedback}>
                <Feedback slug={slug} />
              </section>
            </ErrorBoundary>
            <ErrorBoundary>
              <Recommend blogs={recommendedBlogs} />
            </ErrorBoundary>
          </Stack>
        </div>
        <ErrorBoundary>
          <TableOfContentsSideRail
            className={styles.sideRail}
            headingTree={headingTree}
          />
        </ErrorBoundary>
        <ErrorBoundary>
          <TableOfContents headingTree={headingTree} />
        </ErrorBoundary>
      </div>
    </>
  );

  return (
    <ErrorBoundary
      fallback={
        <div className={frameStyles.root} data-side-rail={false}>
          {content}
        </div>
      }
      key={slug}
    >
      <ArticleFrame hasToc={headingTree.children.length > 0}>
        {content}
      </ArticleFrame>
    </ErrorBoundary>
  );
};
