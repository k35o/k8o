import { ColorSchemeScript } from '@k8ordo/color-scheme';
import { cn } from '@repo/helpers/cn';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { colorScheme } from '@/color-scheme';

import { AppProvider } from './_providers/app';

import '@/i18n';

import './_styles/globals.css';
import { mPlus2, notoSansJp } from './_styles/font';

import styles from './layout.module.css';

export const metadata = {
  title: {
    template: '%s | k8o AI Studio',
    default: 'k8o AI',
  },
  description: 'k8o の AI ツール',
  robots: {
    index: false,
    follow: false,
  },
} satisfies Metadata;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  return (
    <html lang="ja" suppressHydrationWarning>
      <head>
        <ColorSchemeScript scheme={colorScheme} />
      </head>
      <body className={cn(mPlus2.variable, notoSansJp.variable, styles.body)}>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
