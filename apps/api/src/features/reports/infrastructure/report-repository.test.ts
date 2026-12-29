import { db } from '@repo/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../../index.ts';
import { insertReports } from './report-repository.ts';

vi.mock('@repo/database', async () => {
  const { createTestDb } = await import('@repo/database/testing');
  return { db: await createTestDb() };
});

const REPORT = {
  type: 'csp-violation',
  url: 'https://k8o.me/blog/media-pseudos',
  body: { disposition: 'enforce' },
};

const store = async (length: number, at: string): Promise<void> => {
  vi.setSystemTime(new Date(at));
  await insertReports(Array.from({ length }, () => REPORT));
};

const sendAt = async (at: string): Promise<void> => {
  vi.setSystemTime(new Date(at));
  const res = await app.request('/public/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/reports+json' },
    body: JSON.stringify([{ ...REPORT, age: 0, user_agent: 'Mozilla/5.0' }]),
  });
  expect(res.status).toBe(204);
};

const countStored = async (): Promise<number> =>
  (await db.query.reportingReports.findMany()).length;

describe('1 日に保存するレポートの上限', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'Temporal'] });
    await db.delete(db._schema.reportingReports);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('正常系', () => {
    it('直近 24 時間が 999 件なら保存する', async () => {
      await store(999, '2026-12-29T02:00:00.000Z');

      await sendAt('2026-12-29T03:00:00.000Z');

      await expect(countStored()).resolves.toBe(1000);
    });
  });

  describe('異常系', () => {
    it('直近 24 時間が 1000 件なら捨てる', async () => {
      await store(1000, '2026-12-29T02:00:00.000Z');

      await sendAt('2026-12-29T03:00:00.000Z');

      await expect(countStored()).resolves.toBe(1000);
    });
  });

  describe('エッジケース', () => {
    it('1 件も無いところに保存する', async () => {
      await sendAt('2026-12-29T03:00:00.000Z');

      await expect(countStored()).resolves.toBe(1);
    });

    it('24 時間より前のものは数えない', async () => {
      await store(1000, '2026-12-28T02:59:59.999Z');
      await store(999, '2026-12-28T03:00:00.000Z');

      await sendAt('2026-12-29T03:00:00.000Z');
      await sendAt('2026-12-29T03:00:00.000Z');

      await expect(countStored()).resolves.toBe(2000);
    });
  });
});
