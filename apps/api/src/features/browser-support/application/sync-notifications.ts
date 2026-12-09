import { countDiff } from './baseline-diff';
import type { BaselineDiff } from './baseline-diff';

export type SyncNotification = {
  title: string;
  body: string;
  dedupeKey: string;
};

const buildUpdateBody = (diff: BaselineDiff): string => {
  const parts: string[] = [];
  const { newlyCount, widelyCount, statusChangeCount } = countDiff(diff);
  if (newlyCount > 0) {
    parts.push(`Newly: ${String(newlyCount)}件`);
  }
  if (widelyCount > 0) {
    parts.push(`Widely: ${String(widelyCount)}件`);
  }
  if (statusChangeCount > 0) {
    parts.push(`ステータス変更: ${String(statusChangeCount)}件`);
  }
  return parts.join('、');
};

// dedupeKey は版ごと。手動の再同期やトリガーの重なりがあっても、同じ版の更新通知は1回になる
export const updateNotification = (
  version: string,
  diff: BaselineDiff,
): SyncNotification => ({
  title: 'Browser Support更新',
  body: buildUpdateBody(diff),
  dedupeKey: `browser-support:v${version}`,
});
