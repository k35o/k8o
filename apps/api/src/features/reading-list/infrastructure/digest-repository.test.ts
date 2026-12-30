import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  findDigestKeysSince,
  findDigestsSince,
  findLatestDigestBetween,
  saveDigest,
} from './digest-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

const digestOf = (date: string): Parameters<typeof saveDigest>[0] => ({
  date,
  overview: `${date} の全体像`,
  picks: [{ articleId: 1, reason: '書き方が変わる' }],
  topics: [
    { kind: 'release', headline: 'Chrome 158 が出た', articleIds: [2, 3] },
  ],
  articleKey: '1,2,3',
});

describe('digest-repository', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-09T00:00:00.000Z'));
    await db.delete(db._schema.readingDigests);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('保存したまとめを、作った時刻を添えて新しい日から返す', async () => {
      await saveDigest(digestOf('2026-10-07'));
      await saveDigest(digestOf('2026-10-08'));

      const digests = await findDigestsSince('2026-10-01');

      expect(digests.map(({ date }) => date)).toStrictEqual([
        '2026-10-08',
        '2026-10-07',
      ]);
      expect(digests[0]).toStrictEqual({
        date: '2026-10-08',
        overview: '2026-10-08 の全体像',
        picks: [{ articleId: 1, reason: '書き方が変わる' }],
        topics: [
          {
            kind: 'release',
            headline: 'Chrome 158 が出た',
            articleIds: [2, 3],
          },
        ],
        createdAt: '2026-10-09T00:00:00.000Z',
      });
    });

    it('同じ日をもう一度保存すると、中身を置き換え、初めに作った時刻は残す', async () => {
      await saveDigest(digestOf('2026-10-08'));
      vi.setSystemTime(new Date('2026-10-09T03:00:00.000Z'));

      await saveDigest({
        date: '2026-10-08',
        overview: '作り直した全体像',
        picks: [],
        topics: [{ kind: 'report', headline: '調査が出た', articleIds: [4] }],
        articleKey: '1,2,3,4',
      });

      await expect(db.query.readingDigests.findMany()).resolves.toStrictEqual([
        {
          date: '2026-10-08',
          overview: '作り直した全体像',
          picks: [],
          topics: [{ kind: 'report', headline: '調査が出た', articleIds: [4] }],
          articleKey: '1,2,3,4',
          createdAt: '2026-10-09T00:00:00.000Z',
          updatedAt: '2026-10-09T03:00:00.000Z',
        },
      ]);
    });
  });

  describe('異常系', () => {
    it('範囲にまとめが無ければ null を返す', async () => {
      await saveDigest(digestOf('2026-10-08'));

      await expect(
        findLatestDigestBetween('2026-10-01', '2026-10-08'),
      ).resolves.toBeNull();
    });
  });

  describe('エッジケース', () => {
    beforeEach(async () => {
      for (const date of ['2026-10-05', '2026-10-06', '2026-10-07']) {
        await saveDigest(digestOf(date));
      }
    });

    it('最新のまとめは、終わりの日を含めずに、いちばん新しい日から選ぶ', async () => {
      await expect(
        findLatestDigestBetween('2026-10-05', '2026-10-07'),
      ).resolves.toStrictEqual({
        date: '2026-10-06',
        overview: '2026-10-06 の全体像',
        picks: [{ articleId: 1, reason: '書き方が変わる' }],
        topics: [
          {
            kind: 'release',
            headline: 'Chrome 158 が出た',
            articleIds: [2, 3],
          },
        ],
      });
    });

    it('始まりの日ちょうどのまとめは、範囲に入れる', async () => {
      await expect(
        findLatestDigestBetween('2026-10-05', '2026-10-06'),
      ).resolves.toMatchObject({ date: '2026-10-05' });
      const digests = await findDigestsSince('2026-10-06');
      expect(digests.map(({ date }) => date)).toStrictEqual([
        '2026-10-07',
        '2026-10-06',
      ]);
      const keys = await findDigestKeysSince('2026-10-06');
      expect(
        keys.toSorted((a, b) => a.date.localeCompare(b.date)),
      ).toStrictEqual([
        { date: '2026-10-06', articleKey: '1,2,3' },
        { date: '2026-10-07', articleKey: '1,2,3' },
      ]);
    });
  });
});
