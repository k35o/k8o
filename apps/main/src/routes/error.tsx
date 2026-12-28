'use client';

import type { ErrorProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';

import { ErrorFallback } from '@/components/site/error-fallback/error-fallback';

export default function RootError({ reset }: ErrorProps): ReactNode {
  return <ErrorFallback reset={reset} />;
}
