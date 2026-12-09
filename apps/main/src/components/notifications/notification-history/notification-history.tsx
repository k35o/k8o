'use client';

import { ListIcon, ShieldCheckIcon } from '@k8ordo/ui/icons';
import { formatDate } from '@repo/helpers/date/format';
import type { FC, ReactNode } from 'react';

import type { PushLogs } from '@/features/push-notification/interface/queries';
import { useLiveSnapshot } from '@/shared/api/live-snapshot';
import { publicApi, readOrNull } from '@/shared/api/public-api';
import { SITE_URL } from '@/shared/site/site-url';

import styles from './notification-history.module.css';

type PushLog = PushLogs['logs'][number];

const KIND_ICON = {
  readings_updated: <ListIcon size="sm" />,
  browser_support_updated: <ShieldCheckIcon size="sm" />,
} satisfies Record<PushLog['kind'], ReactNode>;

// 通知はこのサイトのページを指すので、開発中やプレビューでもその環境のページへ移れるようパスにする。
const sitePathOf = (url: string | null): string | null => {
  const parsed = url === null ? null : URL.parse(url);
  return parsed?.origin === SITE_URL
    ? `${parsed.pathname}${parsed.hash}`
    : null;
};

const loadPushLogs = (): Promise<PushLogs | null> =>
  readOrNull(publicApi.public['push-logs'].$get());

const Entry: FC<{ log: PushLog }> = ({ log }) => {
  const path = sitePathOf(log.url);
  return (
    <li className={styles.item} data-kind={log.kind}>
      <span aria-hidden="true" className={styles.node}>
        {KIND_ICON[log.kind]}
      </span>
      <div className={styles.content}>
        {path === null ? (
          <p className={styles.title}>{log.title}</p>
        ) : (
          <a className={styles.title} href={path}>
            {log.title}
          </a>
        )}
        <p className={styles.body}>{log.body}</p>
      </div>
    </li>
  );
};

export const NotificationHistory: FC<{ pushLogs: PushLogs }> = ({
  pushLogs,
}) => {
  const { logs } = useLiveSnapshot('push-logs', loadPushLogs, pushLogs);

  if (logs.length === 0) {
    return <p className={styles.empty}>まだ通知の履歴はありません。</p>;
  }

  const days = Map.groupBy(logs, (log) =>
    formatDate(new Date(log.sentAt), 'yyyy-MM-dd'),
  );
  return (
    <div className={styles.root}>
      {[...days].map(([date, dayLogs]) => (
        <section className={styles.day} key={date}>
          <h4 className={styles.date}>
            <time dateTime={date}>
              {formatDate(new Date(`${date}T00:00:00+09:00`), 'M月d日(E)')}
            </time>
          </h4>
          <ul className={styles.list}>
            {dayLogs.map((log) => (
              <Entry key={log.id} log={log} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};
