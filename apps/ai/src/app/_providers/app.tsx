'use client';

import { ColorSchemeProvider } from '@k8ordo/color-scheme';
import { ToastProvider } from '@k8ordo/ui';
import type { FC, PropsWithChildren } from 'react';

import { colorScheme } from '@/color-scheme';
// ui の組み込み文言はこの集合のロケールで描かれるので、ブラウザでも読み込まれる場所に置く
import '@/i18n';

export const AppProvider: FC<PropsWithChildren> = ({ children }) => (
  <ColorSchemeProvider scheme={colorScheme}>
    <ToastProvider>{children}</ToastProvider>
  </ColorSchemeProvider>
);
