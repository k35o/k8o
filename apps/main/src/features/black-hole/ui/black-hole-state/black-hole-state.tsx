'use client';

import { createContext, use, useCallback, useMemo, useState } from 'react';
import type { FC, ReactNode } from 'react';

type Phase = 'absent' | 'released' | 'evaporating';

type BlackHoleState = {
  phase: Phase;
  /** 飲み込んだ文字の数。ページを移っても引き継ぐ */
  mass: number;
  release: () => void;
  evaporate: () => void;
  setMass: (mass: number) => void;
  vanish: () => void;
};

const BlackHoleContext = createContext<BlackHoleState | null>(null);

export const useBlackHole = (): BlackHoleState => {
  const value = use(BlackHoleContext);
  if (value === null) {
    throw new Error('useBlackHole must be used within a BlackHoleProvider');
  }
  return value;
};

export const BlackHoleProvider: FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [phase, setPhase] = useState<Phase>('absent');
  const [mass, setMass] = useState(0);

  const release = useCallback(() => {
    setPhase('released');
  }, []);
  const evaporate = useCallback(() => {
    setPhase('evaporating');
  }, []);
  const vanish = useCallback(() => {
    setPhase('absent');
    setMass(0);
  }, []);

  const value = useMemo(
    () => ({ phase, mass, release, evaporate, setMass, vanish }),
    [phase, mass, release, evaporate, vanish],
  );

  return <BlackHoleContext value={value}>{children}</BlackHoleContext>;
};
