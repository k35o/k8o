import { parseFeed } from '@repo/feed/parse-feed';
import { safeFetch } from '@repo/safe-fetch';
import { readText } from '@repo/safe-fetch/read-text';

// 同じ関数の中で要約も動くので、1本のフィードが応答しないまま上限の300秒を食い潰さないようにする
const FEED_TIMEOUT_MS = 10_000;
// いちばん大きいフィードでも約 2MB
const MAX_FEED_BYTES = 10_000_000;

export type FeedItem = {
  title: string | undefined;
  link: string | undefined;
  // フィードの pubDate が読めないときは生の文字列が入る。
  // 保存前の検証・正規化は呼び出し側で行う。
  publishedAt: string | undefined;
  text?: string;
};

/**
 * 記事の一覧を取得し、大きさに上限を付けて読む。取得に失敗したら `label` で始まるエラーを投げる。
 * 途中で切れた一覧は正しく読めないので、上限を超えても投げる
 */
export const fetchFeedText = async (
  url: string,
  label: string,
  init?: RequestInit,
): Promise<string> => {
  // SSRF 対策: 公開 https URL のみ許可し、リダイレクト先も都度検証する
  const response = await safeFetch(url, {
    ...init,
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${label}: ${response.status} ${response.statusText}`);
  }
  return readText(response, { maxBytes: MAX_FEED_BYTES, overflow: 'throw' });
};

export async function fetchFeedItems(url: string): Promise<FeedItem[]> {
  return parseFeed(await fetchFeedText(url, 'フィード取得失敗'));
}
