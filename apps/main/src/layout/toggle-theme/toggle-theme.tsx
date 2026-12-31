'use client';

import { useColorScheme } from '@k8ordo/color-scheme';
import { IconButton } from '@k8ordo/ui';
import { MoonIcon, SunIcon } from '@k8ordo/ui/icons';
import type { FC } from 'react';

import { spreadFrom } from './spread-from';

import styles from './toggle-theme.module.css';

export const ToggleTheme: FC = () => {
  const [{ scheme }, update] = useColorScheme();

  return (
    <IconButton
      label="テーマを切り替える"
      onClick={({ currentTarget }) => {
        const next = scheme === 'dark' ? 'light' : 'dark';
        const system = matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
        // OS と同じ配色を保存すると、あとで OS を切り替えてもサイトがついていかなくなる
        spreadFrom(currentTarget, () => {
          update({ preference: next === system ? undefined : next });
        });
      }}
    >
      <span className={styles.moon}>
        <MoonIcon size="lg" />
      </span>
      <span className={styles.sun}>
        <SunIcon size="lg" />
      </span>
    </IconButton>
  );
};
