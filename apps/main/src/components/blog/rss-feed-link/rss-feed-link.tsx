'use client';

import { IconButton } from '@k8ordo/ui';
import { RssIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

export const RssFeedLink: FC = () => (
  <IconButton
    color="base"
    href="/blog/feed"
    label="RSSフィード"
    openInNewTab
    variant="solid"
  >
    <RssIcon />
  </IconButton>
);
