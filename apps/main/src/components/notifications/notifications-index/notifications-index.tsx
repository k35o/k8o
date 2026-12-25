import { Heading, Stack } from '@k8ordo/ui';
import type { FC } from 'react';

import { SectionBoundary } from '@/components/site/error-boundary/error-boundary';
import type { PushLogs } from '@/features/push-notification/interface/queries';

import { NotificationHistory } from '../notification-history/notification-history';
import { PushSubscribe } from '../push-subscribe/push-subscribe';

import styles from './notifications-index.module.css';

export const NotificationsIndex: FC<{
  vapidPublicKey: string;
  pushLogs: PushLogs;
}> = ({ vapidPublicKey, pushLogs }) => (
  <div className={styles.root}>
    <Stack gap="xl">
      <Heading level="h2">通知</Heading>
      <Stack gap="xl">
        <SectionBoundary>
          <PushSubscribe vapidPublicKey={vapidPublicKey} />
        </SectionBoundary>
        <section className={styles.history}>
          <Heading level="h3">通知履歴</Heading>
          <SectionBoundary>
            <NotificationHistory pushLogs={pushLogs} />
          </SectionBoundary>
        </section>
      </Stack>
    </Stack>
  </div>
);
