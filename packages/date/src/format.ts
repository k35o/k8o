const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'] as const;

// 実行環境のタイムゾーンに任せると、サーバー（UTC）とブラウザで日付がずれて hydration mismatch を起こす
const TIME_ZONE = 'Asia/Tokyo';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/u;

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * 時刻を日本時間の日付にする。日付だけの文字列（yyyy-MM-dd）は、その日付のまま返す。
 * オフセットの無い時刻のように、どの時点か決まらない文字列は RangeError を投げる
 */
export const dateInJapan = (
  at: Temporal.Instant | string,
): Temporal.PlainDate => {
  if (typeof at === 'string' && DATE_ONLY.test(at)) {
    return Temporal.PlainDate.from(at);
  }
  return Temporal.Instant.from(at).toZonedDateTimeISO(TIME_ZONE).toPlainDate();
};

/** 日付（yyyy-MM-dd）が日本時間で始まる時点を返す */
export const startOfDayInJapan = (date: string): Temporal.Instant =>
  Temporal.PlainDate.from(date).toZonedDateTime(TIME_ZONE).toInstant();

/** 日付を yyyy・MM・M・dd・d・E（曜日）の書式で整形する */
export const formatDate = (
  date: Temporal.PlainDate,
  formatStr = 'yyyy年M月d日(E)',
): string => {
  const replacements: Record<string, string> = {
    yyyy: String(date.year),
    MM: pad2(date.month),
    M: String(date.month),
    dd: pad2(date.day),
    d: String(date.day),
    E: WEEKDAYS[date.dayOfWeek - 1] ?? '',
  };

  return formatStr.replaceAll(
    /yyyy|MM|dd|M|d|E/gu,
    (token) => replacements[token] ?? token,
  );
};

if (import.meta.vitest) {
  const { describe, expect, it } = import.meta.vitest;

  describe('dateInJapan', () => {
    it('時刻を日本時間の日付にする', () => {
      expect(dateInJapan('2025-12-31T14:59:59.999Z').toString()).toBe(
        '2025-12-31',
      );
      expect(dateInJapan('2025-12-31T15:00:00.000Z').toString()).toBe(
        '2026-01-01',
      );
    });

    it('Instant も受け取る', () => {
      expect(
        dateInJapan(Temporal.Instant.from('2025-12-31T15:00:00Z')).toString(),
      ).toBe('2026-01-01');
    });

    it('記事の frontmatter にある、空白区切りで時だけのオフセットの時刻を読む', () => {
      expect(dateInJapan('2025-05-24 14:00:00.000000+00').toString()).toBe(
        '2025-05-24',
      );
    });

    it('日付だけの文字列は、その日付のまま返す', () => {
      expect(dateInJapan('2025-03-17').toString()).toBe('2025-03-17');
    });

    it('オフセットの無い時刻と、日付として読めない文字列は投げる', () => {
      expect(() => dateInJapan('2025-03-17T00:00:00')).toThrow(RangeError);
      expect(() => dateInJapan('2025-02-30')).toThrow(RangeError);
      expect(() => dateInJapan('3/17')).toThrow(RangeError);
    });
  });

  describe('startOfDayInJapan', () => {
    it('日本時間の 0 時を返す', () => {
      expect(startOfDayInJapan('2026-01-01').toString()).toBe(
        '2025-12-31T15:00:00Z',
      );
    });
  });

  describe('formatDate', () => {
    it('書式を渡さなければ、曜日まで出す', () => {
      expect(formatDate(Temporal.PlainDate.from('2022-01-01'))).toBe(
        '2022年1月1日(土)',
      );
    });

    it('月曜から日曜までの曜日を出す', () => {
      const monday = Temporal.PlainDate.from('2026-12-21');
      expect(
        Array.from({ length: 7 }, (_, days) =>
          formatDate(monday.add({ days }), 'E'),
        ).join(''),
      ).toBe('月火水木金土日');
    });

    it('ゼロ埋めの有無を書き分ける', () => {
      const date = Temporal.PlainDate.from('2022-03-05');
      expect(formatDate(date, 'yyyy/MM/dd')).toBe('2022/03/05');
      expect(formatDate(date, 'M月d日')).toBe('3月5日');
    });
  });
}
