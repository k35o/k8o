import { Accordion, Badge, Stack } from '@k8ordo/ui';
import { dateInJapan, formatDate } from '@repo/date';
import type { FC } from 'react';

import { STATUS_META } from '@/components/site/browser-support-status/status-meta';
import type {
  BrowserSupportFeatureChange,
  SupportStatus,
} from '@/features/browser-support/interface/queries';

import styles from './browser-support-recent-changes.module.css';

type ChangeGroup = {
  upstreamVersion: string;
  changedAt: string;
  changes: BrowserSupportFeatureChange[];
};

// changedAt 降順で渡される前提で、同期バッチ単位に連続グループ化する。強制再同期では
// 同一バージョンが別時刻のバッチとして再記録されうるため、バージョンだけでなく
// changedAt(バッチ内で同一の時刻)も一致条件に含める。
const groupBySyncBatch = (
  changes: BrowserSupportFeatureChange[],
): ChangeGroup[] => {
  const groups: ChangeGroup[] = [];
  for (const change of changes) {
    const last = groups.at(-1);
    if (
      last !== undefined &&
      last.upstreamVersion === change.upstreamVersion &&
      last.changedAt === change.changedAt
    ) {
      last.changes.push(change);
    } else {
      groups.push({
        upstreamVersion: change.upstreamVersion,
        changedAt: change.changedAt,
        changes: [change],
      });
    }
  }
  return groups;
};

const groupByStatus = (
  changes: BrowserSupportFeatureChange[],
): Array<[SupportStatus, BrowserSupportFeatureChange[]]> => [
  ...Map.groupBy(changes, (change) => change.status),
];

export const BrowserSupportRecentChanges: FC<{
  changes: BrowserSupportFeatureChange[];
}> = ({ changes }) => {
  const groups = groupBySyncBatch(changes);
  const latest = groups[0];
  if (latest === undefined) {
    return null;
  }
  return (
    <section className={styles.root}>
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Button level="h3">
            <span className={styles.summary}>
              <span>最近の更新</span>
              <span className={styles.latest}>
                {formatDate(dateInJapan(latest.changedAt), 'yyyy/MM/dd')}
                {groupByStatus(latest.changes).map(
                  ([status, features]) =>
                    `・${STATUS_META[status].label} ${features.length}件`,
                )}
              </span>
            </span>
          </Accordion.Button>
          <Accordion.Panel>
            <div className={styles.panel}>
              <Stack gap="lg">
                {groups.map((group) => (
                  <div
                    className={styles.group}
                    key={`${group.upstreamVersion}-${group.changedAt}`}
                  >
                    <p className={styles.groupMeta}>
                      {formatDate(dateInJapan(group.changedAt))}・v
                      {group.upstreamVersion}
                    </p>
                    {groupByStatus(group.changes).map(([status, features]) => (
                      <div className={styles.status} key={status}>
                        <div className={styles.statusLabel}>
                          <Badge
                            size="sm"
                            label={STATUS_META[status].label}
                            tone={STATUS_META[status].tone}
                          />
                        </div>
                        <ul className={styles.features}>
                          {features.map((feature) => (
                            <li
                              className={styles.feature}
                              key={feature.featureId}
                            >
                              <Badge
                                size="sm"
                                label={feature.featureName}
                                tone={STATUS_META[status].tone}
                                variant="outline"
                              />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ))}
              </Stack>
            </div>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    </section>
  );
};
