import { startOfDayInJapan } from '@repo/date';
import { buildRssFeed } from '@repo/feed/build-rss';

import { toTimestamp } from '../../../shared/time/to-timestamp.ts';
import {
  findDigestsSince,
  findLatestDigestBetween,
} from '../infrastructure/digest-repository.ts';
import type { StoredReadingDigest } from '../infrastructure/digest-repository.ts';
import {
  findArticleSummaries,
  findRecentArticles,
} from '../infrastructure/reading-list-repository.ts';
import type { ArticleSummary } from '../infrastructure/reading-list-repository.ts';
import { digestHtml } from './digest-html.ts';
import { readingDateOf, readingDayTitle } from './reading-date.ts';
import { toReadingDays } from './reading-days.ts';
import type { ReadingDay } from './reading-days.ts';
import { READING_LIST_FEED_URL, READING_LIST_URL } from './reading-list-url.ts';
import { readingWindowStart } from './reading-window.ts';

// 日付の変わり目ではなく、前日までの記事を取り込み終える同期（vercel.json の cron、00:00 UTC）の
// 日本時間 9 時を境に、前日の分を出す。日付の変わり目で出すと、前日の途中の形を見せて、翌朝にもう一度見させる
const PUBLISH_DELAY = { hours: 9 };

const firstUnpublishedDateOf = (now: Temporal.Instant): string =>
  readingDateOf(now.subtract(PUBLISH_DELAY));

const findPublishedReadings = async (
  now: Temporal.Instant,
): Promise<{ days: ReadingDay[]; digests: StoredReadingDigest[] }> => {
  const since = readingWindowStart(now);
  const [articles, digests] = await Promise.all([
    findRecentArticles(toTimestamp(since)),
    findDigestsSince(readingDateOf(since)),
  ]);
  const firstUnpublishedDate = firstUnpublishedDateOf(now);
  return {
    days: toReadingDays(articles, digests).filter(
      ({ date }) => date < firstUnpublishedDate,
    ),
    digests,
  };
};

// 直近 90 日のうち出した日の記事を、日ごとのまとめに入れて新しい日から返す
export const getReadingList = async (
  now: Temporal.Instant,
): Promise<{ days: ReadingDay[] }> => {
  const { days } = await findPublishedReadings(now);
  return { days };
};

// getReadingList の記事の要約。一覧より大きいので、読むときまで分けておく
export const getReadingSummaries = async (
  now: Temporal.Instant,
): Promise<{ summaries: ArticleSummary[] }> => ({
  summaries: await findArticleSummaries(toTimestamp(readingWindowStart(now))),
});

// 出した日のうちまとめのある最新の日を、getReadingList の 1 日と同じ形で返す
export const getLatestReadingDay = async (
  now: Temporal.Instant,
): Promise<{ day: ReadingDay | null }> => {
  const digest = await findLatestDigestBetween(
    readingDateOf(readingWindowStart(now)),
    firstUnpublishedDateOf(now),
  );
  if (digest === null) {
    return { day: null };
  }
  const articles = await findRecentArticles(
    toTimestamp(startOfDayInJapan(digest.date)),
  );
  return {
    day:
      toReadingDays(articles, [digest]).find(
        ({ date }) => date === digest.date,
      ) ?? null,
  };
};

// 同期の回で新しく出した日（前日）を、getReadingList の 1 日と同じ形で返す。記事の無い日は null
export const getNewlyPublishedReadingDay = async (
  now: Temporal.Instant,
): Promise<ReadingDay | null> => {
  const firstUnpublishedDate = firstUnpublishedDateOf(now);
  const date = Temporal.PlainDate.from(firstUnpublishedDate)
    .subtract({ days: 1 })
    .toString();
  const [articles, digest] = await Promise.all([
    findRecentArticles(toTimestamp(startOfDayInJapan(date))),
    findLatestDigestBetween(date, firstUnpublishedDate),
  ]);
  return (
    toReadingDays(articles, digest === null ? [] : [digest]).find(
      (day) => day.date === date,
    ) ?? null
  );
};

// 出した日のうちまとめのある日を、1 日 1 件で配る
export const getReadingListFeed = async (
  now: Temporal.Instant,
): Promise<string> => {
  const { days, digests } = await findPublishedReadings(now);
  const dayByDate = new Map(days.map((day) => [day.date, day]));
  return buildRssFeed({
    title: 'k8o Readings',
    description:
      'AIとWebフロントエンドまわりの記事を、日ごとにまとめています。',
    feedUrl: READING_LIST_FEED_URL,
    siteUrl: READING_LIST_URL,
    items: digests.flatMap((digest) => {
      const day = dayByDate.get(digest.date);
      return day === undefined
        ? []
        : [
            {
              title: readingDayTitle(digest.date),
              description: digestHtml(digest.overview, day),
              url: `${READING_LIST_URL}#${digest.date}`,
              date: digest.createdAt,
              categories: [],
            },
          ];
    }),
  });
};
