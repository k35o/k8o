import { Button, Heading } from '@k8ordo/ui';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import styles from './not-found.module.css';

export const metadata = {
  title: '見つかりません',
} satisfies Metadata;

export default function NotFound(): ReactNode {
  return (
    <main className={styles.root}>
      <div className={styles.message}>
        <Heading level="h1">ページが見つかりません</Heading>
        <p className={styles.description}>
          URL
          が間違っているか、ページが削除されたか、非公開になった可能性があります。
        </p>
      </div>
      {/* root の not-found はすべてのページに送られるので、Link を描く Client Component を足さず、素の a にする */}
      <Button href="/chat" size="lg">
        k8o AI Studio を開く
      </Button>
    </main>
  );
}
