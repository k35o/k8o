'use client';

import { Button } from '@k8ordo/ui';
import { PresentationIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

// href は k8o.me のデッキ（/talks/<slug>）
export const SlideLinkButton: FC<{ href: string }> = ({ href }) => (
  <Button
    href={href}
    size="sm"
    startIcon={<PresentationIcon size="sm" />}
    variant="outline"
  >
    スライドを見る
  </Button>
);
