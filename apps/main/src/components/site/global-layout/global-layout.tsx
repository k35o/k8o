import { href } from '@k8ordo/framework';
import type { FC, ReactNode } from 'react';

import { BlackHoleStage } from '@/components/black-hole/black-hole-stage/black-hole-stage';
import { BlackHoleProvider } from '@/components/black-hole/black-hole-state/black-hole-state';
import { Logo } from '@/components/site/brand-icons/logo';
import type { BaselineChecks } from '@/features/browser-support/interface/queries';

import { BrowserSupportNotice } from '../browser-support-notice/browser-support-notice';
import { ErrorBoundary } from '../error-boundary/error-boundary';
import { Background } from './background/background';
import { Dock } from './dock/dock';
import { Footer } from './footer/footer';
import { HeaderActions } from './header-actions/header-actions';
import { HeaderNav } from './header-nav/header-nav';
import { Header } from './header/header';

import styles from './global-layout.module.css';

const NO_BASELINE_CHECKS: BaselineChecks = {
  features: [],
  recommendedVersions: {},
};

const MAIN_ID = 'main-content';
const SKIP_LINK_LABEL_ID = 'skip-link-label';

export const GlobalLayout: FC<{
  children: ReactNode;
  baselineChecks?: BaselineChecks;
}> = ({ children, baselineChecks = NO_BASELINE_CHECKS }) => (
  <div className={styles.root}>
    {/* 字の span はフォーカスするまで描かず、描かないあいだは中身から名前が出ないので、
        aria-labelledby でその span を指す */}
    <a
      aria-labelledby={SKIP_LINK_LABEL_ID}
      className={styles.skipLink}
      href={`#${MAIN_ID}`}
    >
      <span className={styles.skipLinkText} id={SKIP_LINK_LABEL_ID}>
        本文へ移動
      </span>
    </a>
    <Background />
    <ErrorBoundary>
      <BrowserSupportNotice
        probeIds={baselineChecks.features.map(({ featureId }) => featureId)}
        recommendedVersions={baselineChecks.recommendedVersions}
      />
    </ErrorBoundary>
    <ErrorBoundary>
      <Header>
        <a href={href('/')}>
          <h1>
            <span className={styles.srOnly}>k8o</span>
            <Logo className={styles.logo} />
          </h1>
        </a>
        <ErrorBoundary>
          <HeaderNav />
        </ErrorBoundary>
        <HeaderActions />
      </Header>
    </ErrorBoundary>
    <BlackHoleProvider>
      <main className={styles.main} id={MAIN_ID}>
        {children}
      </main>
      <ErrorBoundary>
        <BlackHoleStage pageId={MAIN_ID} />
      </ErrorBoundary>
    </BlackHoleProvider>
    <Footer />
    <ErrorBoundary>
      <Dock />
    </ErrorBoundary>
  </div>
);
