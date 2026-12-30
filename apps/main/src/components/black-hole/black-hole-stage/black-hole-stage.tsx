'use client';

import { usePathname } from '@k8ordo/framework';
import { lazy, Suspense } from 'react';
import type { FC } from 'react';

import { useBlackHole } from '../black-hole-state/black-hole-state';

// ほとんどの人は放たないので、放つまで読み込まない
const LoadedStage = lazy(async () => import('./loaded-stage'));

// スライドは main の中から position: fixed で画面を覆うので、main を曲げると main の大きさに縮む
const isSlideDeck = (pathname: string): boolean =>
  /^\/talks\/[^/]+\/?$/u.test(pathname);

/** 放ったブラックホールを、ページを移っても画面に置き続ける */
export const BlackHoleStage: FC<{ pageId: string }> = ({ pageId }) => {
  const { phase } = useBlackHole();
  const pathname = usePathname();

  if (phase === 'absent' || isSlideDeck(pathname)) return null;
  return (
    <Suspense fallback={null}>
      <LoadedStage pageId={pageId} />
    </Suspense>
  );
};
