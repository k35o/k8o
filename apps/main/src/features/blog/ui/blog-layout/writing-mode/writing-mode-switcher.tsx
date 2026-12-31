'use client';

import { IconButton } from '@k8ordo/ui';
import { TextHorizontalIcon, TextVerticalIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import { useWritingMode } from './writing-mode-context';

export const WritingModeSwitcher: FC = () => {
  const { mode, toggle } = useWritingMode();
  const isVertical = mode === 'vertical';

  return (
    <IconButton
      color="base"
      label={isVertical ? '横書きで読む' : '縦書きで読む'}
      onClick={toggle}
      size="md"
      variant="solid"
    >
      {isVertical ? (
        <TextHorizontalIcon size="md" />
      ) : (
        <TextVerticalIcon size="md" />
      )}
    </IconButton>
  );
};
