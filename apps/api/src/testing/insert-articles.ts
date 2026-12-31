import { db } from '@repo/database';

type ArticleRow = typeof db._schema.articles.$inferInsert;

/** id が 1 のソースを足す */
export const insertArticleSource = async (title = 'Example'): Promise<void> => {
  await db.insert(db._schema.articleSources).values({
    id: 1,
    title,
    url: 'https://example.com/feed',
    type: 'feed',
  });
};

/** id が 1 のソースの記事を足す。省いた列は id から決める */
export const insertArticles = async (
  rows: Array<Partial<ArticleRow> & { id: number; publishedAt: string }>,
): Promise<void> => {
  await db.insert(db._schema.articles).values(
    rows.map((row) => ({
      articleSourceId: 1,
      title: `記事${row.id}`,
      url: `https://example.com/${row.id}`,
      ...row,
    })),
  );
};
