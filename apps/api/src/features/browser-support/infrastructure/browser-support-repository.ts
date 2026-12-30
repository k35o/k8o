import { parseBaselineDataset } from '@repo/baseline/model';
import type { BaselineDataset } from '@repo/baseline/model';
import { db } from '@repo/database';
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  lt,
  notInArray,
} from '@repo/database/orm';
import type {
  BrowserSupportChangeStatus,
  BrowserSupportSyncResult,
  BrowserSupportSyncTrigger,
} from '@repo/database/schema';

import { daysBefore } from '../../../shared/time/days-before.ts';
import { toTimestamp } from '../../../shared/time/to-timestamp.ts';

// schema 由来の型も上位層へはここから配る（reading-list-repository と同じ形）。
export type {
  BrowserSupportSyncResult,
  BrowserSupportSyncTrigger,
} from '@repo/database/schema';

export type ActiveDatasetRecord = {
  upstreamVersion: string;
  ingestedAt: string;
  dataset: BaselineDataset;
};

// ロールバックに備えて superseded を直近何世代残すか。可用性のためではない
// (DB 障害時は superseded も読めない)ので、少数でよい。
const KEEP_SUPERSEDED = 3;

// 変更履歴の保持期間。main の表示窓(30日)より十分長く取り、それより古い行は
// 世代置換のたびに削る。
const CHANGE_RETENTION_DAYS = 90;

export type ActiveDatasetMeta = Pick<
  ActiveDatasetRecord,
  'upstreamVersion' | 'ingestedAt'
>;

export type FeatureChangeInput = {
  featureId: string;
  featureName: string;
  status: BrowserSupportChangeStatus;
  // null は baseline(newly/widely)への新規到達、非 null は baseline 内の遷移
  previousStatus: BrowserSupportChangeStatus | null;
};

export const findActiveDataset =
  async (): Promise<ActiveDatasetRecord | null> => {
    const rows = await db
      .select({
        upstreamVersion: db._schema.browserSupportDatasets.upstreamVersion,
        ingestedAt: db._schema.browserSupportDatasets.ingestedAt,
        data: db._schema.browserSupportDatasets.data,
      })
      .from(db._schema.browserSupportDatasets)
      .where(eq(db._schema.browserSupportDatasets.state, 'active'))
      .orderBy(desc(db._schema.browserSupportDatasets.id))
      .limit(1);
    const row = rows[0];
    if (row === undefined) {
      return null;
    }
    // 自分が書いたデータでも読み時に検証する。壊れた active は「データ無し」に落とし、
    // 表示エラーではなく再同期で回復できる状態にする。
    const dataset = parseBaselineDataset(row.data);
    if (dataset === null) {
      return null;
    }
    return {
      upstreamVersion: row.upstreamVersion,
      ingestedAt: row.ingestedAt,
      dataset,
    };
  };

// data 列は数 MB のブロブなので、版と取り込み時刻だけを読む
export const findActiveDatasetMeta =
  async (): Promise<ActiveDatasetMeta | null> => {
    const rows = await db
      .select({
        upstreamVersion: db._schema.browserSupportDatasets.upstreamVersion,
        ingestedAt: db._schema.browserSupportDatasets.ingestedAt,
      })
      .from(db._schema.browserSupportDatasets)
      .where(eq(db._schema.browserSupportDatasets.state, 'active'))
      .orderBy(desc(db._schema.browserSupportDatasets.id))
      .limit(1);
    return rows[0] ?? null;
  };

export type BrowserSupportFeatureChange = FeatureChangeInput & {
  upstreamVersion: string;
  changedAt: string;
};

export const findRecentFeatureChanges = (
  since: string,
  limit: number,
): Promise<BrowserSupportFeatureChange[]> => {
  const changes = db._schema.browserSupportFeatureChanges;
  return db
    .select({
      featureId: changes.featureId,
      featureName: changes.featureName,
      status: changes.status,
      previousStatus: changes.previousStatus,
      upstreamVersion: changes.upstreamVersion,
      changedAt: changes.changedAt,
    })
    .from(changes)
    .where(gte(changes.changedAt, since))
    .orderBy(desc(changes.changedAt), desc(changes.id))
    .limit(limit);
};

export type SyncRunSummary = {
  createdAt: string;
  result: BrowserSupportSyncResult;
  trigger: BrowserSupportSyncTrigger;
};

export const findRecentSyncRuns = (
  limit: number,
): Promise<SyncRunSummary[]> => {
  const runs = db._schema.browserSupportSyncRuns;
  return db
    .select({
      createdAt: runs.createdAt,
      result: runs.result,
      trigger: runs.trigger,
    })
    .from(runs)
    .orderBy(desc(runs.id))
    .limit(limit);
};

// 世代の置換。libSQL HTTP ドライバの interactive transaction は往復ごとにロックを
// 保持しタイムアウトしやすいため、単一リクエストの db.batch(暗黙トランザクション)で
// アトミックに行う。ブロブ方式なので文数はデータ量に依らず定数。
export const applyDataset = async (
  dataset: BaselineDataset,
  changes: FeatureChangeInput[],
): Promise<void> => {
  const datasets = db._schema.browserSupportDatasets;
  const featureChanges = db._schema.browserSupportFeatureChanges;
  const now = Temporal.Now.instant();
  // 同一バッチの全行に同じ時刻を刻む。main はこの時刻で同期単位のグループ表示をする。
  const changedAt = toTimestamp(now);
  await db.batch([
    // 手動の強制再同期(同一バージョン)は既存行を消してから入れ直す
    db
      .delete(datasets)
      .where(eq(datasets.upstreamVersion, dataset.upstreamVersion)),
    db
      .update(datasets)
      .set({ state: 'superseded' })
      .where(eq(datasets.state, 'active')),
    db.insert(datasets).values({
      upstreamVersion: dataset.upstreamVersion,
      state: 'active',
      data: dataset,
    }),
    db
      .delete(datasets)
      .where(
        and(
          eq(datasets.state, 'superseded'),
          notInArray(
            datasets.id,
            db
              .select({ id: datasets.id })
              .from(datasets)
              .where(eq(datasets.state, 'superseded'))
              .orderBy(desc(datasets.id))
              .limit(KEEP_SUPERSEDED),
          ),
        ),
      ),
    db
      .delete(featureChanges)
      .where(
        lt(
          featureChanges.changedAt,
          toTimestamp(daysBefore(now, CHANGE_RETENTION_DAYS)),
        ),
      ),
    ...(changes.length > 0
      ? [
          // 同期が重なると、どちらも同じ前の版と比べて同じ変化を持つ。この版の同じ機能の行を
          // 消してから入れ、履歴に 2 回載せない。変化の無い再同期で履歴を消さないよう、
          // 変化があるときだけ流す
          db.delete(featureChanges).where(
            and(
              eq(featureChanges.upstreamVersion, dataset.upstreamVersion),
              inArray(
                featureChanges.featureId,
                changes.map(({ featureId }) => featureId),
              ),
            ),
          ),
          db.insert(featureChanges).values(
            changes.map((change) => ({
              ...change,
              upstreamVersion: dataset.upstreamVersion,
              changedAt,
            })),
          ),
        ]
      : []),
  ]);
};

export const recordSyncRun = async (run: {
  trigger: BrowserSupportSyncTrigger;
  result: BrowserSupportSyncResult;
  upstreamVersion: string | null;
  detail: string | null;
  durationMs: number;
}): Promise<void> => {
  await db.insert(db._schema.browserSupportSyncRuns).values(run);
};

// 同じ異常の警報は dedupeKey で 1 件にまとめ、最初に記録した時刻を残す
export const recordSyncAlert = async (alert: {
  title: string;
  body: string;
  dedupeKey: string;
}): Promise<void> => {
  await db
    .insert(db._schema.browserSupportAlerts)
    .values(alert)
    .onConflictDoNothing({
      target: db._schema.browserSupportAlerts.dedupeKey,
    });
};

export type SyncAlertSummary = {
  title: string;
  body: string;
  createdAt: string;
};

export const findRecentSyncAlerts = (
  limit: number,
): Promise<SyncAlertSummary[]> => {
  const alerts = db._schema.browserSupportAlerts;
  return db
    .select({
      title: alerts.title,
      body: alerts.body,
      createdAt: alerts.createdAt,
    })
    .from(alerts)
    .orderBy(desc(alerts.id))
    .limit(limit);
};
