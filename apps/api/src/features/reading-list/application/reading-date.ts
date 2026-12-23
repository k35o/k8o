import { dateInJapan, formatDate } from '@repo/date';

// 読む人の 1 日に合わせ、日付（YYYY-MM-DD）は日本時間で区切る
export const readingDateOf = (at: Temporal.Instant | string): string =>
  dateInJapan(at).toString();

export const readingDayTitle = (date: string): string =>
  `${formatDate(Temporal.PlainDate.from(date), 'M月d日(E)')}のReadings`;

// 新しい日から並べる。日の中の記事は、渡した順のまま
export const groupByReadingDate = <Article extends { publishedAt: string }>(
  articles: readonly Article[],
): Array<{ date: string; articles: Article[] }> =>
  [...Map.groupBy(articles, ({ publishedAt }) => readingDateOf(publishedAt))]
    .map(([date, dayArticles]) => ({ date, articles: dayArticles }))
    .toSorted((a, b) => b.date.localeCompare(a.date));
