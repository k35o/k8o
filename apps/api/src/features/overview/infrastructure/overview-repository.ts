import { db } from '@repo/database';
import { count, max, sum } from '@repo/database/orm';

export type Overview = {
  blogs: { published: number; drafts: number; totalViews: number };
  inquiries: { total: number; latestReceivedAt: string | null };
  readingList: {
    articles: number;
    sources: number;
    latestPublishedAt: string | null;
  };
};

export const findOverview = async (): Promise<Overview> => {
  const [blogCounts, viewRow, inquiryRow, articleRow, sourceRow] =
    await Promise.all([
      db
        .select({ published: db._schema.blogs.published, value: count() })
        .from(db._schema.blogs)
        .groupBy(db._schema.blogs.published),
      db
        .select({ value: sum(db._schema.blogViews.views) })
        .from(db._schema.blogViews),
      db
        .select({
          value: count(),
          latestReceivedAt: max(db._schema.comments.createdAt),
        })
        .from(db._schema.comments),
      db
        .select({
          value: count(),
          latestPublishedAt: max(db._schema.articles.publishedAt),
        })
        .from(db._schema.articles),
      db.select({ value: count() }).from(db._schema.articleSources),
    ]);

  return {
    blogs: {
      published: blogCounts.find((row) => row.published)?.value ?? 0,
      drafts: blogCounts.find((row) => !row.published)?.value ?? 0,
      totalViews: Number(viewRow[0]?.value ?? 0),
    },
    inquiries: {
      total: inquiryRow[0]?.value ?? 0,
      latestReceivedAt: inquiryRow[0]?.latestReceivedAt ?? null,
    },
    readingList: {
      articles: articleRow[0]?.value ?? 0,
      sources: sourceRow[0]?.value ?? 0,
      latestPublishedAt: articleRow[0]?.latestPublishedAt ?? null,
    },
  };
};
