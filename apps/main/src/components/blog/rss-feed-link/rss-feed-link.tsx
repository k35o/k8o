'use client';

import { IconButton } from '@k8ordo/ui';
import { RssIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

export const RssFeedLink: FC = () => (
  <IconButton
    color="base"
    href="/blog/feed"
    label="RSSフィード"
    rel="noopener noreferrer"
    target="_blank"
    variant="solid"
  >
    <RssIcon />
  </IconButton>
);
