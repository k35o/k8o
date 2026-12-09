'use client';

import { IconButton } from '@k8ordo/ui';
import { BellIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

export const NotificationsLink: FC = () => (
  <IconButton href="/notifications" label="通知">
    <BellIcon size="lg" />
  </IconButton>
);
