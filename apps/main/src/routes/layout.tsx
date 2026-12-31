import '@/styles/globals.css';
import type { LayoutProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { GlobalLayout } from '@/components/site/global-layout/global-layout';
import { OfflineNotice } from '@/components/site/offline-notice/offline-notice';
import { RootErrorBoundary } from '@/components/site/root-error-boundary/root-error-boundary';
import { getBlogFeatureIds } from '@/features/blog/interface/queries';
import { WritingModeProvider } from '@/features/blog/ui/blog-layout/writing-mode/writing-mode-context';
import { getBaselineChecks } from '@/features/browser-support/interface/queries';

import styles from '../components/site/root-layout.module.css';

export default async function RootLayout({
  children,
}: LayoutProps<'/'>): Promise<ReactNode> {
  const baselineChecks = await getBaselineChecks(await getBlogFeatureIds());
  const gaId = process.env['GOOGLE_ANALYTICS_ID'];

  return (
    // React は、ViewTransition の外だけが変わったときに画面全体の切り替えを取り消す。名前を自分で
    // 付けておくと取り消さず、ページの中身を重ねて切り替えられる
    <html lang="ja" style={{ viewTransitionName: 'root' }}>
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
