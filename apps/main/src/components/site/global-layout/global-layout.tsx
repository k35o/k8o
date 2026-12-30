import type { FC, ReactNode } from 'react';

import type { BaselineChecks } from '@/features/browser-support/interface/queries';

import { BrowserSupportNotice } from '../browser-support-notice/browser-support-notice';
import { ErrorBoundary } from '../error-boundary/error-boundary';
import { PageTransition } from '../page-transition/page-transition';
import { WaterDriver } from '../water/water-driver';
import { Background } from './background/background';
import { Dock } from './dock/dock';
import { Footer } from './footer/footer';
import { HeaderActions } from './header-actions/header-actions';
import { HeaderLogo } from './header-logo/header-logo';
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
    <WaterDriver />
    <PageTransition />
    <ErrorBoundary>
      <BrowserSupportNotice
        probeIds={baselineChecks.features.map(({ featureId }) => featureId)}
        recommendedVersions={baselineChecks.recommendedVersions}
      />
    </ErrorBoundary>
    <ErrorBoundary>
      <Header>
        <HeaderLogo />
        <ErrorBoundary>
          <HeaderNav />
        </ErrorBoundary>
        <HeaderActions />
      </Header>
    </ErrorBoundary>
    <main className={styles.main} id={MAIN_ID}>
      {children}
    </main>
    <Footer />
    <ErrorBoundary>
      <Dock />
    </ErrorBoundary>
  </div>
);
