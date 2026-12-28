import { join } from 'node:path';

import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';

import type { db } from './db.ts';
import { relations, schema } from './schema/index.ts';
import { increment } from './utils.ts';

/** すべてのマイグレーションを当てた `db`。メモリーに置き、作るたびに別のものになる */
export const createTestDb = async (): Promise<typeof db> => {
  const testDb = drizzle(createClient({ url: ':memory:' }), {
    schema: { ...schema, ...relations },
  });
  await migrate(testDb, {
    migrationsFolder: join(import.meta.dirname, '../migrations'),
  });
  return Object.assign(testDb, { _schema: schema, _utils: { increment } });
};
