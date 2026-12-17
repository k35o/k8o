'use client';

import { Drawer } from '@k8ordo/ui';
import Link from 'next/link';
import { Suspense, useLayoutEffect, useState } from 'react';
import type { FC, ReactNode } from 'react';

import { ToggleTheme } from '@/app/_components/toggle-theme';

import { CurrentToolNav, ToolNav } from '../tool-nav';
import { SidebarMenuContext, useSidebarMenu } from './sidebar-menu';
import { SignOutButton } from './sign-out-button';

import styles from './tool-frame.module.css';

type SidebarBodyProps = {
  sidebar: ReactNode;
};

const SidebarBody: FC<SidebarBodyProps> = ({ sidebar }) => {
  const { close } = useSidebarMenu();
  return (
    <div className={styles.body}>
      <div className={styles.nav}>
        {/* /chat/[threadId] のプリレンダーでは ID が決まらず、現在地のセグメントを読むと止まるので、
            ナビだけを待たせて枠の残りを静的な殻に入れる */}
        <Suspense fallback={<ToolNav current={null} onNavigate={close} />}>
          <CurrentToolNav onNavigate={close} />
        </Suspense>
      </div>
      {sidebar}
      <div className={styles.footer}>
        <SignOutButton />
        <ToggleTheme />
      </div>
    </div>
  );
};

type ToolFrameProps = {
  sidebar: ReactNode;
  children: ReactNode;
};

export const ToolFrame: FC<ToolFrameProps> = ({ sidebar, children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  // 枠ごと Activity で隠れたあと表示に戻ったとき、メニューを開いたまま出さない。ふだんの開け閉めは
  // Modal に close() させ、閉じるアニメーションとメニューのボタンへのフォーカスの戻りを残す
  useLayoutEffect(
    () => () => {
      setMenuOpen(false);
    },
    [],
  );
  const menu = {
    open: (): void => {
      setMenuOpen(true);
    },
    close: (): void => {
      setMenuOpen(false);
    },
  };

  return (
    <SidebarMenuContext value={menu}>
      <div className={styles.root}>
        <aside className={styles.sidebar}>
          <div className={styles.brand}>
            <Link className={styles.brandLink} href="/chat">
              k8o AI Studio
            </Link>
          </div>
          <SidebarBody sidebar={sidebar} />
        </aside>

        <Drawer
          isOpen={menuOpen}
          onChange={setMenuOpen}
          side="left"
          title="k8o AI Studio"
        >
          {/* 閉じている間は中身を描画しない。常設のサイドバーと同じ内容が DOM に二重にあると、
              ランドマークが重複するため。 */}
          {menuOpen ? <SidebarBody sidebar={sidebar} /> : null}
        </Drawer>

        <main className={styles.main}>{children}</main>
      </div>
    </SidebarMenuContext>
  );
};
