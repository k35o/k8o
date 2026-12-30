'use client';

import { useEffect } from 'react';
import type { FC } from 'react';

import { driveWaterByScroll } from './water-loop';

/**
 * スクロールで水を動かす。背景の絵と分けておき、これを置かない Storybook では、
 * スクロールしても背景が揺れない
 */
export const WaterDriver: FC = () => {
  useEffect(() => driveWaterByScroll(), []);
  return null;
};
