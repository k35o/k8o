'use client';

import { Button } from '@k8ordo/ui';
import { PlusIcon } from '@k8ordo/ui/icons';
import type { FC, ReactNode } from 'react';

import { AnchorLink } from '@/app/_components/anchor-link';

import { useSidebarMenu } from './sidebar-menu';

import styles from './sidebar-section.module.css';

type SidebarSectionProps = {
  heading: string;
  newLabel: string;
  children: ReactNode;
};

export const SidebarSection: FC<SidebarSectionProps> = ({
  heading,
  newLabel,
  children,
}) => {
  const { close } = useSidebarMenu();
  return (
    // スロットは DOM で包まれずにサイドバーの flex の直下に入るので、ここで残りの高さを取って一覧をスクロールさせる
    <div className={styles.root}>
      <div className={styles.actions}>
        <Button
          color="primary"
          href="/chat"
          renderAnchor={(props) => <AnchorLink {...props} onNavigate={close} />}
          size="sm"
          startIcon={<PlusIcon size="sm" />}
          variant="solid"
        >
          {newLabel}
        </Button>
      </div>
      <p className={styles.heading}>{heading}</p>
      <div className={styles.list}>{children}</div>
    </div>
  );
};
