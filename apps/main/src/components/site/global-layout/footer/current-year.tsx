'use client';

import { dateInJapan } from '@repo/date';
import type { ReactNode } from 'react';

// ビルドの年で固めず、見ている時点の年を出す
export function CurrentYear(): ReactNode {
  return dateInJapan(Temporal.Now.instant()).year;
}
