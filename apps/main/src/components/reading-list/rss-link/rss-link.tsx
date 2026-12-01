'use client';

import { IconButton } from '@k8ordo/ui';
import { RssIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

export const RssLink: FC = () => (
  <IconButton
    color="base"
    href="/reading-list/feed"
    label="RSSフィード"
    rel="noopener noreferrer"
    target="_blank"
    variant="solid"
  >
    <RssIcon />
  </IconButton>
);
