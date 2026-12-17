'use client';

import { IconButton } from '@k8ordo/ui';
import { ChevronLeftIcon, ChevronRightIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

type Props = {
  direction: 'prev' | 'next';
  disabled: boolean;
  onAction: () => void;
};

// スライド送りは軽い同期更新なので、transition で包まれる action ではなく素の onClick を使う
// （transition だと保留中は aria-busy になって押しても走らず、連打や他の保留中アクションとの絡みで
// 操作が詰まる）。
export const NavButton: FC<Props> = ({ direction, disabled, onAction }) => (
  <IconButton
    disabled={disabled}
    label={direction === 'prev' ? '前のスライド' : '次のスライド'}
    onClick={() => {
      onAction();
    }}
  >
    {direction === 'prev' ? <ChevronLeftIcon /> : <ChevronRightIcon />}
  </IconButton>
);
