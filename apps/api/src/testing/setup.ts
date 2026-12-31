import { beforeEach, vi } from 'vitest';

const testDatabase = vi.hoisted(() => ({
  // DB を読まないテストのファイルでは、作らないままにする
  clear: null as (() => Promise<void>) | null,
}));

vi.mock('@repo/database', async () => {
  const { clearTestDb, createTestDb } = await import('@repo/database/testing');
  const db = await createTestDb();
  testDatabase.clear = (): Promise<void> => clearTestDb(db);
  return { db };
});

beforeEach(async () => {
  await testDatabase.clear?.();
});
