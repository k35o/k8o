'use client';

import { IconButton } from '@k8ordo/ui';
import { TextVerticalIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import { useWritingMode } from './writing-mode-context';

export const WritingModeSwitcher: FC = () => {
  const { mode, toggle } = useWritingMode();
  const isVertical = mode === 'vertical';

  return (
    <IconButton
      action={toggle}
      aria-pressed={isVertical}
      color={isVertical ? 'primary' : 'base'}
      label="縦書きで読む"
      size="md"
      variant="solid"
    >
      <TextVerticalIcon size="md" />
    </IconButton>
  );
};
