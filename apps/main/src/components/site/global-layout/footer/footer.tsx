import { href } from '@k8ordo/framework';
import { Suspense } from 'react';
import type { ReactNode } from 'react';

import { ErrorBoundary } from '../../error-boundary/error-boundary';
import { Copyright } from './copyright';

import styles from './footer.module.css';

const builtCopyright = (
  <p className={styles.copyright}>©︎ 2024〜2026 k8o. All Rights Reserved.</p>
);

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
      <ErrorBoundary fallback={builtCopyright}>
        <Suspense fallback={builtCopyright}>
          <Copyright />
        </Suspense>
      </ErrorBoundary>
    </footer>
  );
}
