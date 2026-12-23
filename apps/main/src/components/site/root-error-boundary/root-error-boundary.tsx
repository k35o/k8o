'use client';

import { Button, Heading } from '@k8ordo/ui';
import type { FC, ReactNode } from 'react';

import { useBaselineSupport } from '@/components/site/browser-support-notice/use-baseline-support';
import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { Background } from '@/components/site/global-layout/background/background';
import type { BaselineCheckFeature } from '@/features/browser-support/interface/queries';
import { reportClientError } from '@/shared/browser/report-client-error';

import { UnsupportedBrowserScreen } from './unsupported-browser-screen';

import styles from './root-error-boundary.module.css';

const UnexpectedErrorScreen: FC<{ error: unknown; reset: () => void }> = ({
  error,
  reset,
}) => (
  <div className={styles.root}>
    <Background />
    <title>問題が発生しました | k8o</title>
    <div className={styles.message}>
      <Heading level="h1">問題が発生しました</Heading>
      <p className={styles.description}>
        予期しないエラーが発生しました。再試行しても解決しない場合は、時間をおいて再度お試しください。
      </p>
      <code className={styles.detail}>{String(error)}</code>
    </div>
    <Button onClick={reset} size="lg">
      再試行
    </Button>
  </div>
);

const RootErrorScreen: FC<{
  error: unknown;
  features: BaselineCheckFeature[];
  reset: () => void;
}> = ({ error, features, reset }) =>
  useBaselineSupport(features.map(({ featureId }) => featureId)) ? (
    <UnexpectedErrorScreen error={error} reset={reset} />
  ) : (
    <UnsupportedBrowserScreen error={error} features={features} />
  );

const renderRootErrorScreen = (
  features: BaselineCheckFeature[],
  error: unknown,
  reset: () => void,
): ReactNode => (
  <RootErrorScreen error={error} features={features} reset={reset} />
);

// ルートレイアウトの部品の失敗は、routes/error.tsx の外で起きる。k8ordo にはそれを受ける
// global-error も root の onUncaughtError の口も無いので、ここで受けて報告する
export const RootErrorBoundary: FC<{
  children: ReactNode;
  features: BaselineCheckFeature[];
}> = ({ children, features }) => (
  <ErrorBoundary
    fallback={(error, reset) => renderRootErrorScreen(features, error, reset)}
    onError={reportClientError}
  >
    {children}
  </ErrorBoundary>
);
