'use client';

import { Button, Heading } from '@k8ordo/ui';
import type { FC, ReactNode } from 'react';

import { BROWSER_SUPPORT_ERROR_MESSAGE } from '@/components/site/browser-support-notice/messages';
import { useBaselineSupport } from '@/components/site/browser-support-notice/use-baseline-support';
import { toBrowserFamilies } from '@/components/site/browser-support-status/browser-families';
import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { supportsBaseline } from '@/features/browser-support/interface/baseline-support';
import type { BaselineCheckFeature } from '@/features/browser-support/interface/queries';
import { reportClientError } from '@/shared/browser/report-client-error';

import styles from './root-error-boundary.module.css';

const UnsupportedBrowserScreen: FC<{
  error: unknown;
  features: BaselineCheckFeature[];
}> = ({ error, features }) => {
  const missingFeatures = features.filter(
    ({ featureId }) => !supportsBaseline([featureId]),
  );

  return (
    <div className={styles.root}>
      <title>お使いのブラウザでは表示できません | k8o</title>
      <div className={styles.message}>
        <Heading level="h1">お使いのブラウザでは表示できません</Heading>
        <p className={styles.description}>{BROWSER_SUPPORT_ERROR_MESSAGE}</p>
      </div>
      <section className={styles.missing}>
        <Heading level="h2">使えなかった機能と、使えるバージョン</Heading>
        <ul className={styles.features}>
          {missingFeatures.map(({ featureId, name, support }) => (
            <li className={styles.feature} key={featureId}>
              <p className={styles.featureName}>{name}</p>
              <dl className={styles.versions}>
                {toBrowserFamilies(support).map(({ label, version }) => (
                  <div className={styles.version} key={label}>
                    <dt className={styles.browser}>{label}</dt>
                    <dd>{version === null ? '未対応' : `${version} 以降`}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </section>
      <code className={styles.detail}>{String(error)}</code>
    </div>
  );
};

const UnexpectedErrorScreen: FC<{ error: unknown; reset: () => void }> = ({
  error,
  reset,
}) => (
  <div className={styles.root}>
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
