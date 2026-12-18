import { describe, expect, it } from 'vitest';

import { readingDayNotification } from './reading-day-notification.ts';
import type { ReadingDay } from './reading-days.ts';

const day: ReadingDay = {
  date: '2026-12-08',
  articleCount: 18,
  overview: 'Hono 5.0のメジャーリリースとChrome 159の出荷がありました。',
  picks: [],
  topics: [],
  remainingArticles: [],
};

describe('readingDayNotification', () => {
  describe('正常系', () => {
    it('その日の題と記事の数を題にし、まとめを本文にして、その日の段へ案内する', () => {
      expect(readingDayNotification(day)).toStrictEqual({
        title: '12月8日(火)のReadings（18本）',
        body: 'Hono 5.0のメジャーリリースとChrome 159の出荷がありました。',
        url: 'https://k8o.me/reading-list#2026-12-08',
        dedupeKey: 'readings:2026-12-08',
      });
    });
  });

  describe('エッジケース', () => {
    it('まとめを作れなかった日は、記事の数を本文にする', () => {
      expect(readingDayNotification({ ...day, overview: null }).body).toBe(
        '18本の記事を追加しました。',
      );
    });
  });
});
