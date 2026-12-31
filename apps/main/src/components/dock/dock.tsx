'use client';

import type { FC, ReactNode } from 'react';

import { useIsScrollingDown } from '@/shared/browser/use-is-scrolling-down';

import { DOCK_SLOT_ID } from './dock-slot';

import styles from './dock.module.css';

/** 画面の下に浮かぶドックの枠。`children` に行き先の `li` を並べ、ページの項目は `useDockSlot` で足す */
export const Dock: FC<{ children: ReactNode }> = ({ children }) => {
  const isScrollingDown = useIsScrollingDown();

  return (
    <div className={styles.root} data-scrolling-down={isScrollingDown}>
      <nav aria-label="メイン" className={styles.nav}>
        <ul className={styles.list}>{children}</ul>
      </nav>
      <div className={styles.slot} id={DOCK_SLOT_ID} />
    </div>
  );
};

/** ドックの項目のうち、ページへ移るもの */
export const DockLink: FC<{
  icon: ReactNode;
  label: string;
  href: string;
  current: 'page' | 'true' | undefined;
}> = ({ icon, label, href, current }) => (
  <a aria-current={current} className={styles.item} href={href}>
    {icon}
    {label}
  </a>
);
