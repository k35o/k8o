import { safeFetch } from '@repo/helpers/url/safe-fetch';

import { parseFeed } from './parse-feed.ts';

// 同じ関数の中で要約も動くので、1本のフィードが応答しないまま上限の300秒を食い潰さないようにする
const FEED_TIMEOUT_MS = 10_000;

export type FeedItem = {
  title: string | undefined;
  link: string | undefined;
  // フィードの pubDate が読めないときは生の文字列が入る。
  // 保存前の検証・正規化は呼び出し側で行う。
  publishedAt: string | undefined;
  text?: string;
};

export async function fetchFeedItems(url: string): Promise<FeedItem[]> {
  // SSRF 対策: 公開 https URL のみ許可し、リダイレクト先も都度検証する
  const response = await safeFetch(url, {
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(
      `フィード取得失敗: ${response.status} ${response.statusText}`,
    );
  }
  return parseFeed(await response.text());
}
