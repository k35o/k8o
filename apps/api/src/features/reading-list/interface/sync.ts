// push-notification は別 feature だが、通知の記録の配線は HTTP 境界(interface)の責務と
// して interface 間 import を許容する（browser-support/interface/sync.ts と同じ扱い）。
import { recordPushLog } from '../../push-notification/interface/commands.ts';
import { syncReadingList } from '../application/sync-reading-list.ts';
import type { ReadingListSyncSummary } from '../application/sync-reading-list.ts';

export const runArticleSync = (): Promise<ReadingListSyncSummary> =>
  syncReadingList({
    notify: (notification) =>
      recordPushLog({ kind: 'readings_updated', ...notification }),
  });
