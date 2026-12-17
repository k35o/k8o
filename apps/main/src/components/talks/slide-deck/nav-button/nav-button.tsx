'use client';

import { IconButton } from '@k8ordo/ui';
import { ChevronLeftIcon, ChevronRightIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

type Props = {
  direction: 'prev' | 'next';
  disabled: boolean;
  onAction: () => void;
};

export const NavButton: FC<Props> = ({ direction, disabled, onAction }) => (
  <IconButton
    action={onAction}
    disabled={disabled}
    label={direction === 'prev' ? '前のスライド' : '次のスライド'}
  >
    {direction === 'prev' ? <ChevronLeftIcon /> : <ChevronRightIcon />}
  </IconButton>
);
