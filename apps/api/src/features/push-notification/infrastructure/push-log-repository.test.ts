import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../../index.ts';
import { insertPushLog } from './push-log-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

const READINGS = {
  kind: 'readings_updated',
  title: '10月8日(木)のReadings（3本）',
  body: 'Chrome 158の出荷と、CSSの新しい関数の解説がありました。',
  url: 'https://k8o.me/reading-list#2026-10-08',
  dedupeKey: 'readings:2026-10-08',
} as const;

const BROWSER_SUPPORT = {
  kind: 'browser_support_updated',
  title: '1件の機能がBaseline Newly availableになりました',
  body: 'Newly available: Anchor positioning',
  url: 'https://k8o.me/browser-support',
  dedupeKey: 'browser-support:3.40.1',
} as const;

const publicPushLogs = async (): Promise<unknown> => {
  const res = await app.request('/public/push-logs');
  expect(res.status).toBe(200);
  return res.json();
};

describe('通知の記録', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-10-09T00:21:00.000Z'));
    await db.delete(db._schema.pushLogs);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  describe('正常系', () => {
    it('Web Push の鍵（VAPID）の環境変数が無くても記録し、送信の成否は 0 にする', async () => {
      vi.stubEnv('VAPID_PUBLIC_KEY', undefined);
      vi.stubEnv('VAPID_PRIVATE_KEY', undefined);
      vi.stubEnv('VAPID_SUBJECT', undefined);

      await insertPushLog(READINGS);

      await expect(db.query.pushLogs.findMany()).resolves.toStrictEqual([
        {
          id: expect.any(Number),
          kind: 'readings_updated',
          title: '10月8日(木)のReadings（3本）',
          body: 'Chrome 158の出荷と、CSSの新しい関数の解説がありました。',
          url: 'https://k8o.me/reading-list#2026-10-08',
          dedupeKey: 'readings:2026-10-08',
          succeeded: 0,
          failed: 0,
          sentAt: '2026-10-09T00:21:00.000Z',
        },
      ]);
    });

    it('記録したものは /public/push-logs に、id・kind・title・body・url・sentAt だけの形で新しい順に出る', async () => {
      await insertPushLog(READINGS);
      vi.setSystemTime(new Date('2026-10-09T06:00:00.000Z'));
      await insertPushLog(BROWSER_SUPPORT);

      await expect(publicPushLogs()).resolves.toStrictEqual({
        logs: [
          {
            id: expect.any(Number),
            kind: 'browser_support_updated',
            title: '1件の機能がBaseline Newly availableになりました',
            body: 'Newly available: Anchor positioning',
            url: 'https://k8o.me/browser-support',
            sentAt: '2026-10-09T06:00:00.000Z',
          },
          {
            id: expect.any(Number),
            kind: 'readings_updated',
            title: '10月8日(木)のReadings（3本）',
            body: 'Chrome 158の出荷と、CSSの新しい関数の解説がありました。',
            url: 'https://k8o.me/reading-list#2026-10-08',
            sentAt: '2026-10-09T00:21:00.000Z',
          },
        ],
      });
    });
  });

  describe('エッジケース', () => {
    it('同じ dedupeKey で 2 回目を記録しても、1 回目の行だけが残る', async () => {
      await insertPushLog(READINGS);
      vi.setSystemTime(new Date('2026-10-09T01:21:00.000Z'));
      await insertPushLog({ ...READINGS, title: '2 回目の題' });

      await expect(
        db.query.pushLogs.findMany({ columns: { title: true, sentAt: true } }),
      ).resolves.toStrictEqual([
        {
          title: '10月8日(木)のReadings（3本）',
          sentAt: '2026-10-09T00:21:00.000Z',
        },
      ]);
    });

    it('同じ dedupeKey を同時に記録しても、1 行になる', async () => {
      await Promise.all([insertPushLog(READINGS), insertPushLog(READINGS)]);

      await expect(db.query.pushLogs.findMany()).resolves.toHaveLength(1);
    });
  });
});
