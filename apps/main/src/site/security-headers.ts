import { SERVICE_WORKER_TRUSTED_TYPES_POLICY } from '../shared/browser/service-worker-script-url.ts';
import { DEMO_ORIGIN_PLACEHOLDER } from '../shared/demo/demo-origin.ts';
import { DEMO_TRUSTED_TYPES_POLICY } from '../shared/demo/demo-trusted-html.ts';

export type DeployTarget = 'preview' | 'production';

type SiteEnvironment = 'development' | DeployTarget;

const toHeaderValue = (directives: readonly string[]): string =>
  directives.map((directive) => `${directive};`).join(' ');

// Vercel は preview の HTML にだけ Toolbar を差し込む
const toolbarOf = (environment: SiteEnvironment): string[] =>
  environment === 'preview' ? ['https://vercel.live'] : [];

const scriptHostsOf = (environment: SiteEnvironment): string[] => [
  'https://www.googletagmanager.com',
  ...toolbarOf(environment),
];

export const securityHeaders = (
  environment: SiteEnvironment,
): Readonly<Record<string, string>> => {
  const isDev = environment === 'development';
  return {
    'Content-Security-Policy': toHeaderValue([
      "default-src 'self'",
      // 頭はページごとのハッシュを持てないので、inline の script は <meta> の CSP（pagePolicy）で縛る
      [
        "script-src 'self' 'unsafe-inline'",
        ...scriptHostsOf(environment),
        ...(isDev ? ["'unsafe-eval'"] : []),
      ].join(' '),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' https: blob: data:",
      "font-src 'self'",
      "worker-src 'self' blob:",
      `connect-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://api.k8o.me${isDev ? ' https://api.k8o.localhost:* https://*.api.k8o.localhost:*' : ''}`,
      [
        "frame-src 'self' https://codepen.io https://www.googletagmanager.com",
        ...toolbarOf(environment),
      ].join(' '),
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      'report-to csp-endpoint',
      // Safari/WebKit は localhost の http でも https に強制アップグレードするため、
      // dev では付けない（Chromium は localhost を例外扱いするので気づきにくい）
      ...(isDev ? [] : ['upgrade-insecure-requests']),
    ]),
    // 強制すると、生の文字列を渡す sink が止まる。sink とポリシーを作るものは Report-Only でだけ縛り、
    // 違反を集める
    'Content-Security-Policy-Report-Only': toHeaderValue([
      "require-trusted-types-for 'script'",
      `trusted-types ${DEMO_TRUSTED_TYPES_POLICY} ${SERVICE_WORKER_TRUSTED_TYPES_POLICY}`,
      'report-to csp-endpoint',
    ]),
    // preview と dev のレポートは、api が Origin を許可しないので受け付けられない
    'Reporting-Endpoints': 'csp-endpoint="https://api.k8o.me/public/reports"',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  };
};

// 記事の動く例の文書の頭の <meta> の CSP。文書は inline の script と style だけを動かし、読みに行けるのは
// サイトの画像・音源・フォントだけ（connect-src は閉じたまま）。blob: の画像は、例が自分で作った画像を描くため。記事は文書を fetch して iframe の srcdoc に入れ、文書は応答の頭を通らないので、
// 制限は文書が自分で持つ
export const DEMO_META_CONTENT_SECURITY_POLICY = toHeaderValue([
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  `img-src ${DEMO_ORIGIN_PLACEHOLDER} blob:`,
  `media-src ${DEMO_ORIGIN_PLACEHOLDER}`,
  `font-src ${DEMO_ORIGIN_PLACEHOLDER}`,
  "base-uri 'none'",
  "form-action 'none'",
]);

// framework() が書き出す各ページの <meta> の CSP。framework は payload と React の inline の script の
// ハッシュを足すので、ここにはアプリの inline の script（テーマ）のハッシュを渡す。記事の動く例の文書は
// iframe の srcdoc で記事の CSP を引き継ぐので、例の文書の inline の script のハッシュも渡す。router は
// ページを読み直さずに移り、最初に読んだページの <meta> が残るので、例の無いページにも同じものを書く
export const pagePolicy = (
  environment: DeployTarget,
  colorSchemeScriptHash: string,
  demoScriptHashes: readonly string[],
): Readonly<Record<string, readonly string[]>> => ({
  'script-src': [
    "'self'",
    colorSchemeScriptHash,
    ...demoScriptHashes,
    ...scriptHostsOf(environment),
  ],
});
