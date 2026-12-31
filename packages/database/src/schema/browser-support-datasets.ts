import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

const DATASET_STATES = ['active', 'superseded'] as const;
type BrowserSupportDatasetState = (typeof DATASET_STATES)[number];

// web-features 上流から取り込んだ正規化済みデータセットの世代管理。active は常に1行で、
// main の表示はこの1行だけを読む。superseded は可用性のためではなくロールバック用に
// 直近数世代を保持する（DB 障害時は superseded も読めないため可用性層にはならない）。
// 検証拒否は行を作らず sync_runs 側に記録する。
// data はアプリ側スキーマ（@repo/baseline の BaselineDataset）で検証する JSON ペイロード。
export const browserSupportDatasets = sqliteTable(
  'browser_support_datasets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    upstreamVersion: text('upstream_version').notNull(),
    state: text('state').$type<BrowserSupportDatasetState>().notNull(),
    data: text('data', { mode: 'json' }).notNull(),
    ingestedAt: text('ingested_at')
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (table) => [
    // 1 つの版は 1 行だけにする。同じ版をもう一度取り込むと、先に行を消してから入れるので、
    // この制約では止まらず、後の取り込みで置き換わる
    uniqueIndex('browser_support_datasets_upstream_version_idx').on(
      table.upstreamVersion,
    ),
    index('browser_support_datasets_state_idx').on(table.state),
    check(
      'browser_support_datasets_state_check',
      sql`${table.state} IN ('active', 'superseded')`,
    ),
  ],
);
