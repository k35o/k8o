import type {
  ArticleSource,
  ReadingArticle,
} from '../infrastructure/reading-list-repository.ts';
import type { ArticleCandidate } from './article-candidates.ts';

type ArticleTitle = { url: string; title: string };

type ArticleChanges = {
  newArticles: ArticleCandidate[];
  titleUpdates: ArticleTitle[];
};

// 同じ投稿とみなすための、出どころ・日時・題の組
const postKey = (post: {
  sourceTitle: string | undefined;
  publishedAt: string;
  title: string;
}): string => JSON.stringify([post.sourceTitle, post.publishedAt, post.title]);

// 候補を、保存済みの記事と比べて、足す記事と題を直す記事に分ける
export const selectArticleChanges = ({
  candidates,
  sources,
  existingArticles,
  recentArticles,
}: {
  candidates: readonly ArticleCandidate[];
  sources: readonly ArticleSource[];
  // 候補と同じ URL の、保存済みの記事
  existingArticles: readonly ArticleTitle[];
  // 候補と同じ期間の、保存済みの記事
  recentArticles: readonly ReadingArticle[];
}): ArticleChanges => {
  const existingByUrl = new Map(existingArticles.map((a) => [a.url, a.title]));
  const sourceTitles = new Map(sources.map(({ id, title }) => [id, title]));
  const knownPosts = new Set(recentArticles.map((article) => postKey(article)));

  const newArticles: ArticleCandidate[] = [];
  const seenNewUrls = new Set<string>();
  const titleUpdates: ArticleTitle[] = [];

  for (const candidate of candidates) {
    const existingTitle = existingByUrl.get(candidate.url);
    if (existingTitle === undefined) {
      // 複数フィードが同一 URL を配信する/同一フィードに同じ link が複数回現れると、
      // articles_url_idx(unique) 違反で INSERT 全体が失敗するため、この同期内で重複排除する
      if (seenNewUrls.has(candidate.url)) {
        continue;
      }
      seenNewUrls.add(candidate.url);
      // サイトがドメインや slug を変えると、フィードは前からある投稿を新しい URL で配り直す。
      // 本文を持つ項目（ページの中の場所を指すもの）は、日付も最初の文から作った題も
      // 重なり得るので、別の記事として扱う
      if (candidate.body === null) {
        const key = postKey({
          sourceTitle: sourceTitles.get(candidate.articleSourceId),
          publishedAt: candidate.publishedAt,
          title: candidate.title,
        });
        if (knownPosts.has(key)) {
          continue;
        }
        knownPosts.add(key);
      }
      newArticles.push(candidate);
    } else if (existingTitle !== candidate.title) {
      titleUpdates.push({ url: candidate.url, title: candidate.title });
    }
  }

  return { newArticles, titleUpdates };
};
