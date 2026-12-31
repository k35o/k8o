'use client';

import { Button } from '@k8ordo/ui';
import type { FC } from 'react';

import { useBlackHole } from '../black-hole-state/black-hole-state';

export const ReleaseButton: FC = () => {
  const { phase, release, evaporate } = useBlackHole();
  return (
    <Button
      aria-disabled={phase === 'evaporating'}
      onClick={phase === 'absent' ? release : evaporate}
      size="lg"
    >
      {phase === 'absent' ? 'ブラックホールを放つ' : '蒸発させる'}
    </Button>
  );
};
