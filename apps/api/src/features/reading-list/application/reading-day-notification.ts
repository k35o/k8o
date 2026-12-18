import { readingDayTitle } from './reading-date.ts';
import type { ReadingDay } from './reading-days.ts';
import { READING_LIST_URL } from './reading-list-url.ts';

export type ReadingDayNotification = {
  title: string;
  body: string;
  url: string;
  dedupeKey: string;
};

export const readingDayNotification = (
  day: ReadingDay,
): ReadingDayNotification => ({
  title: `${readingDayTitle(day.date)}（${String(day.articleCount)}本）`,
  body: day.overview ?? `${String(day.articleCount)}本の記事を追加しました。`,
  url: `${READING_LIST_URL}#${day.date}`,
  // 同じ日に同期をやり直しても、その日の通知は 1 回にする
  dedupeKey: `readings:${day.date}`,
});
