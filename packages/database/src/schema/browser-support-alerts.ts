import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

// 同期の異常（上流メジャー変化・検証失敗・上流リリース停滞など）と、持ち主が手を入れる変化の記録。
// 購読者には送らず、持ち主向けの概要で見る。
export const browserSupportAlerts = sqliteTable(
  'browser_support_alerts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    // 同じ異常を同期のたびに重ねて残さないためのキー
    dedupeKey: text('dedupe_key').notNull(),
    createdAt: text('created_at')
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (table) => [
    uniqueIndex('browser_support_alerts_dedupe_key_idx').on(table.dedupeKey),
    index('browser_support_alerts_created_at_idx').on(table.createdAt),
  ],
);
