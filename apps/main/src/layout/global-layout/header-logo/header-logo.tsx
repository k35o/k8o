'use client';

import { href, usePathname } from '@k8ordo/framework';
import { useEffect, useRef } from 'react';
import type { FC } from 'react';

import { Logo } from '@/components/site/brand-icons/logo';
import { VisuallyHidden } from '@/components/site/visually-hidden/visually-hidden';

import { useSwim } from './use-swim';

import styles from './header-logo.module.css';

export const HeaderLogo: FC = () => {
  const pathname = usePathname();
  const lastPathname = useRef(pathname);
  const [pose, swim] = useSwim();

  // 最初に開いたときは動かさず、ページを移ったときだけ泳ぐ
  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    swim();
  }, [pathname, swim]);

  return (
    <a
      href={href('/')}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) swim();
      }}
      onPointerEnter={swim}
    >
      <h1>
        <VisuallyHidden>k8o</VisuallyHidden>
        <Logo className={styles.logo} pose={pose} />
      </h1>
    </a>
  );
};
