'use client';

import '@repo/black-hole/styles.css';
import { Button } from '@k8ordo/ui';
import { releaseBlackHole } from '@repo/black-hole';
import type { BlackHole } from '@repo/black-hole';
import { useEffect, useEffectEvent, useRef } from 'react';
import type { FC } from 'react';

import { useBlackHole } from '../black-hole-state/black-hole-state';

import styles from './loaded-stage.module.css';

const LoadedStage: FC<{ pageId: string }> = ({ pageId }) => {
  const { phase, mass, evaporate, setMass, vanish } = useBlackHole();
  const arenaRef = useRef<HTMLDivElement>(null);
  const holeRef = useRef<BlackHole | null>(null);

  const start = useEffectEvent((): BlackHole | null => {
    const page = document.querySelector<HTMLElement>(`#${CSS.escape(pageId)}`);
    if (page === null || arenaRef.current === null) return null;
    return releaseBlackHole({
      page,
      arena: arenaRef.current,
      label: 'ブラックホール。つかむか、矢印キーで動かせます',
      mass,
      onMassChange: setMass,
      onVanish: vanish,
    });
  });

  useEffect(() => {
    const hole = start();
    holeRef.current = hole;
    return () => {
      hole?.remove();
      holeRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase === 'evaporating') holeRef.current?.evaporate();
  }, [phase]);

  return (
    <>
      <div className={styles.arena} ref={arenaRef} />
      <div aria-label="ブラックホール" className={styles.panel} role="group">
        <p className={styles.mass}>
          飲み込んだ文字 <span className={styles.count}>{mass}</span>
        </p>
        <Button
          aria-disabled={phase === 'evaporating'}
          color="base"
          onClick={evaporate}
          size="sm"
          variant="outline"
        >
          蒸発させる
        </Button>
      </div>
    </>
  );
};

export default LoadedStage;
