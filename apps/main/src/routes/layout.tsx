import '@/styles/globals.css';
import type { LayoutProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';

import { WritingModeProvider } from '@/components/blog/blog-layout/writing-mode/writing-mode-context';
import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { GlobalLayout } from '@/components/site/global-layout/global-layout';
import { OfflineNotice } from '@/components/site/offline-notice/offline-notice';
import { RootErrorBoundary } from '@/components/site/root-error-boundary/root-error-boundary';
import { ServiceWorkerRegister } from '@/components/site/service-worker-register/service-worker-register';
import { getBlogFeatureIds } from '@/features/blog/interface/queries';
import { getBaselineChecks } from '@/features/browser-support/interface/queries';
import latinRegularUrl from '@/styles/fonts/generated/latin-450.woff2?url';
import latinBoldUrl from '@/styles/fonts/generated/latin-700.woff2?url';

import styles from '../components/site/root-layout.module.css';

export default async function RootLayout({
  children,
}: LayoutProps<'/'>): Promise<ReactNode> {
  const baselineChecks = await getBaselineChecks(await getBlogFeatureIds());
  const gaId = process.env['GOOGLE_ANALYTICS_ID'];
  // 英数字は OS の書体と幅が違い、描いたあとで差し替わると折り返しが変わって layout-shift が出る。
  // preload が無いと、初めての訪問では CSS を読んでからフォントを取りに行き、最初の表示に間に合わない。
  // 日本語の字は差し替わっても幅が変わらず、一緒に preload すると帯域を取り合って最初の表示が遅れるので、
  // 英数字のファイルだけにする。
  // <link rel="preload"> を描くと、React がその要素とは別に同じ preload を head に書き、
  // 2 本になる。@font-face のフォントは CORS で読むので、crossOrigin が無いと別の要求になる
  for (const url of [latinRegularUrl, latinBoldUrl]) {
    preload(url, { as: 'font', crossOrigin: 'anonymous', type: 'font/woff2' });
  }

  return (
    <html lang="ja">
      <head>
        <meta charSet="utf-8" />
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <meta content="k8o" name="application-name" />
        <meta content="k8o" name="author" />
        <meta content="k8o" name="keywords" />
        <meta content="k8o" name="creator" />
        <meta content="k8o" name="publisher" />
        <meta
          content="telephone=no, address=no, email=no"
          name="format-detection"
        />
        <meta content="yes" name="mobile-web-app-capable" />
        <meta content="k8o" name="apple-mobile-web-app-title" />
        <meta content="default" name="apple-mobile-web-app-status-bar-style" />
        <link href="/manifest.webmanifest" rel="manifest" />
        <link
          href="/favicon.ico"
          rel="icon"
          sizes="48x48"
          type="image/x-icon"
        />
        <link href="/icon.png" rel="icon" sizes="180x180" type="image/png" />
        <link
          href="/apple-icon.png"
          rel="apple-touch-icon"
          sizes="180x180"
          type="image/png"
        />
      </head>
      <body className={styles.body}>
        <RootErrorBoundary features={baselineChecks.features}>
          <GlobalLayout baselineChecks={baselineChecks}>
            {/* ページを移っても縦書きの切り替えを保つため、/blog の layout ではなくルートに置く */}
            <WritingModeProvider>{children}</WritingModeProvider>
          </GlobalLayout>
          <ErrorBoundary>
            <OfflineNotice />
          </ErrorBoundary>
          <ErrorBoundary>
            <ServiceWorkerRegister />
          </ErrorBoundary>
        </RootErrorBoundary>
        {/* /_vercel/speed-insights/script.js は Vercel だけが配るので、vite dev では読まない */}
        {import.meta.env.PROD && (
          <script defer src="/_vercel/speed-insights/script.js" />
        )}
        {gaId !== undefined && gaId !== '' && (
          <>
            {/* type で止めて取りに行かせず、ga-init.js が load の後に写して type を外す */}
            <script
              defer
              id="gtag-js"
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              type="text/plain"
            />
            <script data-ga-id={gaId} defer src="/ga-init.js" />
          </>
        )}
      </body>
    </html>
  );
}
