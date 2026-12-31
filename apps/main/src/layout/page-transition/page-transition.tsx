'use client';

import { useNavigationGeneration } from '@k8ordo/router/host';
import { ViewTransition } from 'react';
import type { FC } from 'react';

/**
 * ページを移るたびに、画面を短く重ねて切り替える。
 * React は ViewTransition が入れ替わるコミットでだけ遷移を始めるので、ページの世代ごとに空のものを
 * 入れ替える。これ自身は何も描かず、動きは globals.css が持つ
 */
export const PageTransition: FC = () => (
  <ViewTransition default="none" key={useNavigationGeneration()} />
);
