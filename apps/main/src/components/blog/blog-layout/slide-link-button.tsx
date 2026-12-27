'use client';

import { Button } from '@k8ordo/ui';
import { PresentationIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

// href は k8o.me のデッキ（/talks/<slug>）。デッキは全ページの画像を preload するので、
// 先読みすると開かなくてもその画像がすべて届く
export const SlideLinkButton: FC<{ href: string }> = ({ href }) => (
  <Button
    data-k8ordo-prefetch={false}
    href={href}
    size="sm"
    startIcon={<PresentationIcon size="sm" />}
    variant="outline"
  >
    スライドを見る
  </Button>
);
