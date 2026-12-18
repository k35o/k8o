import {
  findActiveDatasetMeta,
  findRecentSyncAlerts,
  findRecentSyncRuns,
} from '../infrastructure/browser-support-repository.ts';
import type {
  ActiveDatasetMeta,
  SyncAlertSummary,
  SyncRunSummary,
} from '../infrastructure/browser-support-repository.ts';

const RECENT_ALERTS_LIMIT = 5;

export type BrowserSupportSyncStatus = {
  dataset: ActiveDatasetMeta | null;
  lastRun: SyncRunSummary | null;
  recentAlerts: SyncAlertSummary[];
};

export const getBrowserSupportSyncStatus =
  async (): Promise<BrowserSupportSyncStatus> => {
    const [dataset, runs, recentAlerts] = await Promise.all([
      findActiveDatasetMeta(),
      findRecentSyncRuns(1),
      findRecentSyncAlerts(RECENT_ALERTS_LIMIT),
    ]);
    return { dataset, lastRun: runs[0] ?? null, recentAlerts };
  };
