import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../../index.ts';

const PUSH_LOG = {
  id: 5,
  kind: 'readings_updated',
  title: 'Readings を更新しました',
  body: '3件の記事を追加しました',
  url: 'https://k8o.me/reading-list',
  sentAt: '2026-07-06T00:00:00.000Z',
} as const;

describe('GET /public/push-logs', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    vi.setSystemTime(new Date('2026-07-20T00:00:00.000Z'));
    await db.insert(db._schema.pushLogs).values([
      { ...PUSH_LOG, dedupeKey: 'within' },
      {
        ...PUSH_LOG,
        id: 4,
        sentAt: '2026-07-05T23:59:59.999Z',
        dedupeKey: 'too-old',
      },
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('直近2週間の通知の履歴だけを返し、CDN に10分置く', async () => {
      const res = await app.request('/public/push-logs');

      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(
        'public, max-age=60, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400',
      );
      await expect(res.json()).resolves.toStrictEqual({ logs: [PUSH_LOG] });
    });
  });
});
