import { db } from '@repo/database';
import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  max,
  or,
  sql,
} from '@repo/database/orm';
import type { SQL } from '@repo/database/orm';
import type { ArticleSourceType } from '@repo/database/schema';

export type ArticleSource = {
  id: number;
  title: string;
  url: string;
  type: ArticleSourceType;
  createdAt: string;
};

export const findArticleSources = (): Promise<ArticleSource[]> =>
  db.query.articleSources.findMany({
    columns: { id: true, title: true, url: true, type: true, createdAt: true },
    orderBy: (sources) => [sources.id],
  });

export type ReadingArticle = {
  id: number;
  title: string;
  url: string;
  publishedAt: string;
  imageUrl: string | null;
  sourceTitle: string;
};

// 新しい順
export const findRecentArticles = async (
  since: string,
): Promise<ReadingArticle[]> => {
  const rows = await db.query.articles.findMany({
    columns: {
      id: true,
      title: true,
      url: true,
      publishedAt: true,
      imageUrl: true,
    },
    with: {
      articleSource: { columns: { title: true } },
    },
    where: gte(db._schema.articles.publishedAt, since),
    orderBy: (articles) => [desc(articles.publishedAt)],
  });
  return rows.map((article) => ({
    id: article.id,
    title: article.title,
    url: article.url,
    publishedAt: article.publishedAt,
    imageUrl: article.imageUrl,
    sourceTitle: article.articleSource.title,
  }));
};

export type ArticleSummary = { id: number; summary: string };

// k8o が Claude で書いた要約。まだ無い記事は、元の記事の説明（OGP か、ページの中を指すフィードの項目の
// 本文）で代える。どちらも無い記事は返さない
export const findArticleSummaries = async (
  since: string,
): Promise<ArticleSummary[]> => {
  const rows = await db.query.articles.findMany({
    columns: { id: true, summary: true, description: true },
    where: gte(db._schema.articles.publishedAt, since),
    orderBy: (articles) => [desc(articles.publishedAt)],
  });
  return rows.flatMap(({ id, summary, description }) => {
    const text = summary ?? description;
    return text === null ? [] : [{ id, summary: text }];
  });
};

export const findArticleTitlesByUrls = (
  urls: string[],
): Promise<Array<{ url: string; title: string }>> =>
  db.query.articles.findMany({
    columns: { url: true, title: true },
    where: inArray(db._schema.articles.url, urls),
  });

export type NewArticleRow = {
  articleSourceId: number;
  title: string;
  url: string;
  publishedAt: string;
  imageUrl: string | null;
  description: string | null;
  body: string | null;
};

// Vercel Cron は同じ回を二重に起動し得るため、unique 違反を握って冪等にする
export const insertArticlesIgnoringDuplicates = async (
  rows: NewArticleRow[],
): Promise<void> => {
  await db
    .insert(db._schema.articles)
    .values(rows)
    .onConflictDoNothing({ target: db._schema.articles.url });
};

export const updateArticleTitles = async (
  updates: Array<{ url: string; title: string }>,
): Promise<void> => {
  const now = new Date().toISOString();
  await Promise.all(
    updates.map((update) =>
      db
        .update(db._schema.articles)
        .set({ title: update.title, updatedAt: now })
        .where(eq(db._schema.articles.url, update.url)),
    ),
  );
};

export type SummaryTarget = {
  id: number;
  url: string;
  title: string;
  body: string | null;
  summaryAttempts: number;
};

type SummaryTargetCriteria = {
  since: string;
  // 本文を持つ記事のうち、これより短いものは対象にしない
  minBodyChars: number;
  maxAttempts: number;
};

const unsummarizedTarget = ({
  since,
  minBodyChars,
}: Pick<SummaryTargetCriteria, 'since' | 'minBodyChars'>): SQL | undefined =>
  and(
    isNull(db._schema.articles.summary),
    gte(db._schema.articles.publishedAt, since),
    or(
      isNull(db._schema.articles.body),
      gte(sql`length(${db._schema.articles.body})`, minBodyChars),
    ),
  );

export const findSummaryTargets = ({
  since,
  minBodyChars,
  maxAttempts,
  limit,
}: SummaryTargetCriteria & { limit: number }): Promise<SummaryTarget[]> =>
  db.query.articles.findMany({
    columns: {
      id: true,
      url: true,
      title: true,
      body: true,
      summaryAttempts: true,
    },
    where: and(
      unsummarizedTarget({ since, minBodyChars }),
      lt(db._schema.articles.summaryAttempts, maxAttempts),
    ),
    orderBy: (articles) => [desc(articles.publishedAt)],
    limit,
  });

// 読んだ時点の試行回数と一致するときだけ増やす。Vercel Cron が同じ回を二重に起動し、
// 両方が同じ値を読んだときに、同じ記事を2回生成しない（単純な increment だと両方が
// 予約できる）。先の実行が処理中の記事を後の実行が読んだ場合までは防げない
export const reserveSummaryAttempt = async (
  id: number,
  readAttempts: number,
): Promise<boolean> => {
  const result = await db
    .update(db._schema.articles)
    .set({ summaryAttempts: readAttempts + 1 })
    .where(
      and(
        eq(db._schema.articles.id, id),
        isNull(db._schema.articles.summary),
        eq(db._schema.articles.summaryAttempts, readAttempts),
      ),
    );
  return result.rowsAffected > 0;
};

export const releaseSummaryAttempt = async (
  id: number,
  readAttempts: number,
): Promise<void> => {
  await db
    .update(db._schema.articles)
    .set({ summaryAttempts: readAttempts })
    .where(
      and(
        eq(db._schema.articles.id, id),
        eq(db._schema.articles.summaryAttempts, readAttempts + 1),
      ),
    );
};

export const saveArticleSummary = async (
  id: number,
  summary: string,
): Promise<boolean> => {
  const result = await db
    .update(db._schema.articles)
    .set({ summary })
    .where(
      and(eq(db._schema.articles.id, id), isNull(db._schema.articles.summary)),
    );
  return result.rowsAffected > 0;
};

export type ReadingListTotals = {
  articles: number;
  sources: number;
  latestPublishedAt: string | null;
};

export const countReadingList = async (): Promise<ReadingListTotals> => {
  const [articleRow, sourceRow] = await Promise.all([
    db
      .select({
        value: count(),
        latestPublishedAt: max(db._schema.articles.publishedAt),
      })
      .from(db._schema.articles),
    db.select({ value: count() }).from(db._schema.articleSources),
  ]);
  return {
    articles: articleRow[0]?.value ?? 0,
    sources: sourceRow[0]?.value ?? 0,
    latestPublishedAt: articleRow[0]?.latestPublishedAt ?? null,
  };
};

export type SummaryProgress = {
  unsummarized: number;
  summaryGaveUp: number;
};

export const countSummaryProgress = async ({
  since,
  minBodyChars,
  maxAttempts,
}: SummaryTargetCriteria): Promise<SummaryProgress> => {
  const [unsummarized, gaveUp] = await Promise.all([
    db
      .select({ value: count() })
      .from(db._schema.articles)
      .where(unsummarizedTarget({ since, minBodyChars })),
    db
      .select({ value: count() })
      .from(db._schema.articles)
      .where(
        and(
          unsummarizedTarget({ since, minBodyChars }),
          gte(db._schema.articles.summaryAttempts, maxAttempts),
        ),
      ),
  ]);
  return {
    unsummarized: unsummarized[0]?.value ?? 0,
    summaryGaveUp: gaveUp[0]?.value ?? 0,
  };
};
