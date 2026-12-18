import type { BrowserSupportChangeStatus } from '@repo/database/schema';

import type { BaselineDiff } from './baseline-diff.ts';

export type SyncNotification = {
  title: string;
  body: string;
  dedupeKey: string;
};

const STATUS_LABEL = {
  newly: 'Newly available',
  widely: 'Widely available',
} satisfies Record<BrowserSupportChangeStatus, string>;

const MAX_NAMES = 5;

const namesOf = (names: readonly string[]): string => {
  const shown = names.slice(0, MAX_NAMES).join('、');
  const rest = names.length - MAX_NAMES;
  return rest > 0 ? `${shown}ほか${String(rest)}件` : shown;
};

const titleOf = (newly: number, widely: number): string => {
  if (newly > 0 && widely > 0) {
    return `${String(newly)}件の機能がBaseline ${STATUS_LABEL.newly}、${String(widely)}件が${STATUS_LABEL.widely}になりました`;
  }
  return newly > 0
    ? `${String(newly)}件の機能がBaseline ${STATUS_LABEL.newly}になりました`
    : `${String(widely)}件の機能がBaseline ${STATUS_LABEL.widely}になりました`;
};

// Baseline に届いた機能と、Baseline の中で状態が変わった機能を、変わった先の状態ごとに数えて名前を並べる。
// dedupeKey は版ごと。手動の再同期やトリガーの重なりがあっても、同じ版の更新通知は1回になる
export const updateNotification = (
  version: string,
  diff: BaselineDiff,
): SyncNotification => {
  const changed = [
    ...diff.reached,
    ...diff.statusChanges.map(({ feature }) => feature),
  ];
  const namesByStatus = {
    newly: changed.filter((f) => f.status === 'newly').map((f) => f.name),
    widely: changed.filter((f) => f.status === 'widely').map((f) => f.name),
  } satisfies Record<BrowserSupportChangeStatus, string[]>;
  return {
    title: titleOf(namesByStatus.newly.length, namesByStatus.widely.length),
    body: (['newly', 'widely'] as const)
      .filter((status) => namesByStatus[status].length > 0)
      .map(
        (status) =>
          `${STATUS_LABEL[status]}: ${namesOf(namesByStatus[status])}`,
      )
      .join(' / '),
    dedupeKey: `browser-support:v${version}`,
  };
};
