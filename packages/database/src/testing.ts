import { join } from 'node:path';

import { createClient } from '@libsql/client';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';

import type { db } from './db.ts';
import { relations, schema } from './schema/index.ts';
import { increment } from './utils.ts';

type Db = typeof db;

/** すべてのマイグレーションを当てた `db`。メモリーに置き、作るたびに別のものになる */
export const createTestDb = async (): Promise<Db> => {
  const testDb = drizzle(createClient({ url: ':memory:' }), {
    schema: { ...schema, ...relations },
  });
  await migrate(testDb, {
    migrationsFolder: join(import.meta.dirname, '../migrations'),
  });
  return Object.assign(testDb, { _schema: schema, _utils: { increment } });
};

/**
 * すべての表を空にする。マイグレーションが入れた記事やタグも消える。
 * 評価の選択肢（`feedbacks`）だけは残す
 */
export const clearTestDb = async (testDb: Db): Promise<void> => {
  const { feedbacks: _feedbacks, ...tables } = schema;
  await testDb.batch([
    // 表を消す順を外部キーに合わせずに済むよう、照合をコミットのときまで遅らせる
    testDb.run(sql`PRAGMA defer_foreign_keys = ON`),
    ...Object.values(tables).map((table) => testDb.delete(table)),
  ]);
};
