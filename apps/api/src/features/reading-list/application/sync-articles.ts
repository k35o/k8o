import { mapWithConcurrency } from '../../../shared/async/map-with-concurrency.ts';
import { toTimestamp } from '../../../shared/time/to-timestamp.ts';
import { fetchArticleOg } from '../infrastructure/article-og.ts';
import { fetchBrowserReleaseItems } from '../infrastructure/browser-release-source.ts';
import { fetchDevsiteBlogItems } from '../infrastructure/devsite-blog-source.ts';
import { fetchFeedItems } from '../infrastructure/feed-source.ts';
import type { FeedItem } from '../infrastructure/feed-source.ts';
import { fetchGithubReleaseItems } from '../infrastructure/github-release-source.ts';
import {
  findArticleTitlesByUrls,
  findArticleSources,
  findRecentArticles,
  insertArticlesIgnoringDuplicates,
  updateArticleTitles,
} from '../infrastructure/reading-list-repository.ts';
import type {
  ArticleSource,
  NewArticleRow,
} from '../infrastructure/reading-list-repository.ts';
import { toArticleCandidates } from './article-candidates.ts';
import type { ArticleCandidate } from './article-candidates.ts';
import { selectArticleChanges } from './article-changes.ts';
import { readingWindowStart } from './reading-window.ts';
import { truncateText } from './truncate-text.ts';

const OG_CONCURRENCY = 5;
const MAX_DESCRIPTION_CHARS = 300;

const fetchSourceItems = (source: ArticleSource): Promise<FeedItem[]> => {
  switch (source.type) {
    case 'feed':
      return fetchFeedItems(source.url);
    case 'browser-releases':
      return fetchBrowserReleaseItems(source.url);
    case 'devsite-blog':
      return fetchDevsiteBlogItems(source.url);
    case 'github-releases':
      return fetchGithubReleaseItems(source.url, source.title);
  }
};

const fetchCandidates = async (
  sources: readonly ArticleSource[],
  windowStart: Temporal.Instant,
): Promise<{ candidates: ArticleCandidate[]; failedSources: string[] }> => {
  const results = await Promise.allSettled(
    sources.map(async (source) =>
      toArticleCandidates(await fetchSourceItems(source), {
        articleSourceId: source.id,
        windowStart,
      }),
    ),
  );

  const candidates: ArticleCandidate[] = [];
  const failedSources: string[] = [];
  for (const [i, result] of results.entries()) {
    const source = sources[i];
    if (result.status === 'fulfilled') {
      candidates.push(...result.value);
    } else if (source) {
      failedSources.push(source.title);
      console.error(
        `フィード取得失敗: ${source.title} (${source.url})`,
        result.reason,
      );
    }
  }
  return { candidates, failedSources };
};

const toArticleRow = async (
  article: ArticleCandidate,
): Promise<NewArticleRow> =>
  article.body === null
    ? { ...article, ...(await fetchArticleOg(article.url)) }
    : {
        ...article,
        imageUrl: null,
        description: truncateText(article.body, MAX_DESCRIPTION_CHARS),
      };

export type SyncResult = {
  newArticles: number;
  updatedArticles: number;
  failedSources: string[];
};

export async function syncArticles(): Promise<SyncResult> {
  const sources = await findArticleSources();
  const windowStart = readingWindowStart(Temporal.Now.instant());
  const { candidates, failedSources } = await fetchCandidates(
    sources,
    windowStart,
  );

  const [existingArticles, recentArticles] =
    candidates.length === 0
      ? [[], []]
      : await Promise.all([
          findArticleTitlesByUrls(candidates.map(({ url }) => url)),
          findRecentArticles(toTimestamp(windowStart)),
        ]);
  const { newArticles, titleUpdates } = selectArticleChanges({
    candidates,
    sources,
    existingArticles,
    recentArticles,
  });

  if (newArticles.length > 0) {
    await insertArticlesIgnoringDuplicates(
      await mapWithConcurrency(newArticles, OG_CONCURRENCY, toArticleRow),
    );
  }

  if (titleUpdates.length > 0) {
    await updateArticleTitles(titleUpdates);
  }

  return {
    newArticles: newArticles.length,
    updatedArticles: titleUpdates.length,
    failedSources,
  };
}
