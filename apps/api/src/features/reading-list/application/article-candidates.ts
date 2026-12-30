import { isPublicHttpsUrl } from '@repo/safe-fetch/is-public-https-url';

import type { FeedItem } from '../infrastructure/feed-source.ts';
import { truncateText } from './truncate-text.ts';

const MAX_TITLE_CHARS = 120;

export type ArticleCandidate = {
  articleSourceId: number;
  title: string;
  url: string;
  publishedAt: string;
  body: string | null;
};

const firstSentence = (text: string): string => {
  const end = text.search(/[.!?。](?=\s|$)/u);
  return end === -1 ? text : text.slice(0, end + 1);
};

// ソースから読んだ項目のうち、windowStart 以降の、記事として保存できるものを選ぶ
export const toArticleCandidates = (
  items: readonly FeedItem[],
  {
    articleSourceId,
    windowStart,
  }: { articleSourceId: number; windowStart: Temporal.Instant },
): ArticleCandidate[] => {
  const candidates: ArticleCandidate[] = [];
  const titles = items.flatMap(({ title }) =>
    title === undefined ? [] : [title],
  );
  const titlesRepeat = new Set(titles).size < titles.length;

  for (const item of items) {
    if (
      item.link === undefined ||
      item.title === undefined ||
      item.publishedAt === undefined
    ) {
      continue;
    }

    // stored XSS 対策: フィード由来の URL は公開 https URL のみ保存する
    if (!isPublicHttpsUrl(item.link)) {
      continue;
    }

    // フィード由来の日付は生文字列が混ざりうるため、検証して ISO 8601 に正規化する
    const publishedDate = new Date(item.publishedAt);
    if (Number.isNaN(publishedDate.getTime())) {
      continue;
    }

    if (publishedDate.getTime() < windowStart.epochMilliseconds) {
      continue;
    }

    // ページの中の場所を指す項目のページには、ほかの項目も載っている。本文はページではなく
    // フィードの項目から取る。題が日付のように項目の間で重なるフィードは、題で項目を
    // 見分けられないので、本文の最初の文を題にする
    const body =
      item.text !== undefined && new URL(item.link).hash !== ''
        ? item.text
        : null;
    candidates.push({
      articleSourceId,
      title:
        body !== null && titlesRepeat
          ? truncateText(firstSentence(body), MAX_TITLE_CHARS)
          : item.title,
      url: item.link,
      publishedAt: publishedDate.toISOString(),
      body,
    });
  }

  return candidates;
};
