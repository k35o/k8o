'use client';

import { IconButton } from '@k8ordo/ui';
import { MailIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

export const EmailLink: FC = () => (
  <IconButton href="mailto:k8o@k8o.me" label="k8o@k8o.me にメールを送る">
    <MailIcon />
  </IconButton>
);
