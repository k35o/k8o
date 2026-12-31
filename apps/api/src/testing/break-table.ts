import { db } from '@repo/database';
import { sql } from '@repo/database/orm';
import { onTestFinished } from 'vitest';

type Table = (typeof db._schema)[keyof typeof db._schema];

const BROKEN = sql.identifier('broken_table');

/** そのテストが終わるまで、表の読み書きをすべて DB のエラーで失敗させる */
export const breakTable = async (table: Table): Promise<void> => {
  await db.run(sql`ALTER TABLE ${table} RENAME TO ${BROKEN}`);
  onTestFinished(async () => {
    await db.run(sql`ALTER TABLE ${BROKEN} RENAME TO ${table}`);
  });
};
