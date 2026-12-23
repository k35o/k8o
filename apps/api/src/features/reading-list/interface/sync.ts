// push-notification は別 feature だが、通知の配線は HTTP 境界(interface)の責務と
// して interface 間 import を許容する（browser-support/interface/sync.ts と同じ扱い）。
import { sendPushNotification } from '../../push-notification/interface/commands.ts';
import { generateDigests } from '../application/generate-digests.ts';
import type { DigestResult } from '../application/generate-digests.ts';
import { readingDayNotification } from '../application/reading-day-notification.ts';
import { getNewlyPublishedReadingDay } from '../application/reading-list.ts';
import { summarizeArticles } from '../application/summarize-articles.ts';
import type { SummarizeResult } from '../application/summarize-articles.ts';
import { syncArticles } from '../application/sync-articles.ts';
import type { SyncResult } from '../application/sync-articles.ts';

// 関数の上限（Vercel Hobby で300秒）から、締め切りの直前に始めた1件（本文の取得と生成で
// 最大約70秒）と、通知の分を残す
const SUMMARY_DEADLINE_MS = 180_000;
// 日ごとの話題は要約のあとに作る。締め切りの直前に始めた 1 日（生成で最大約 60 秒）を残す
const DIGEST_DEADLINE_MS = 225_000;

export type ArticleSyncSummary = SyncResult & SummarizeResult & DigestResult;

export async function runArticleSync(): Promise<ArticleSyncSummary> {
  const now = Temporal.Now.instant();
  const startedAt = now.epochMilliseconds;
  const { newArticles, updatedArticles, failedSources } = await syncArticles();
  const { summarizedArticles, failedSummaries, summaryAborted } =
    await summarizeArticles(startedAt + SUMMARY_DEADLINE_MS).catch(
      (error: unknown) => {
        // 記事の取り込みは済んでいるので、要約の失敗で通知を止めない
        console.error('記事の要約に失敗しました:', error);
        return {
          summarizedArticles: 0,
          failedSummaries: 0,
          summaryAborted: true,
        };
      },
    );

  const { writtenDigests, failedDigests, digestAborted } =
    await generateDigests(now, startedAt + DIGEST_DEADLINE_MS).catch(
      (error: unknown) => {
        // 記事の取り込みは済んでいるので、話題の失敗で通知を止めない
        console.error('日ごとの話題の生成に失敗しました:', error);
        return { writtenDigests: 0, failedDigests: 0, digestAborted: true };
      },
    );

  if (failedSources.length > 0) {
    // 取得の失敗は持ち主向けの情報なので、公開の通知には入れず api のログにだけ残す
    console.warn('フィード取得に失敗したソース:', failedSources);
  }
  try {
    const day = await getNewlyPublishedReadingDay(Temporal.Now.instant());
    if (day !== null) {
      await sendPushNotification({
        kind: 'readings_updated',
        ...readingDayNotification(day),
      });
    }
  } catch (error) {
    // 通知失敗で同期を失敗にしない（記事はDBに反映済み）。
    console.error('プッシュ通知の送信に失敗しました:', error);
  }

  return {
    newArticles,
    updatedArticles,
    summarizedArticles,
    failedSummaries,
    summaryAborted,
    writtenDigests,
    failedDigests,
    digestAborted,
    failedSources,
  };
}
