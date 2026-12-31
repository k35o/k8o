import { href } from '@k8ordo/framework';
import { dateInJapan } from '@repo/date';
import type { ReactNode } from 'react';

import { BrowserOnly } from '@/components/site/browser-only/browser-only';
import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';

import { CurrentYear } from './current-year';

import styles from './footer.module.css';

// ビルドした年。今の年をまだ求めていないか、求められないブラウザにはこれを出す
const builtYear = dateInJapan(Temporal.Now.instant()).year;

export function Footer(): ReactNode {
  return (
    <footer className={styles.root}>
      <nav aria-label="サイト情報">
        <ul className={styles.links}>
          <li>
            <a className={styles.link} href={href('/about')}>
              About
            </a>
          </li>
          <li>
            <a className={styles.link} href={href('/contact')}>
              Contact
            </a>
          </li>
          <li>
            <a className={styles.link} href={href('/privacy')}>
              Privacy
            </a>
          </li>
        </ul>
      </nav>
      <p className={styles.copyright}>
        ©︎ 2024〜
        <ErrorBoundary fallback={builtYear}>
          <BrowserOnly fallback={builtYear}>
            <CurrentYear />
          </BrowserOnly>
        </ErrorBoundary>{' '}
        k8o. All Rights Reserved.
      </p>
    </footer>
  );
}
