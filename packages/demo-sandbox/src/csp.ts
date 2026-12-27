import { ORIGIN_PLACEHOLDER } from './document-parts.ts';

// 実行ページの中の例には、応答の頭と文書の <meta> の両方が効き、使えるのは両方が許すものだけになる。1つの列から
// 作り、片方にだけ足した許可を残さない。blob: の画像は、例が自分で作った画像を描くため
const fetchDirectives = (site: string): string[] => [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  `img-src ${site} blob:`,
  `media-src ${site}`,
  `font-src ${site}`,
];

const toPolicy = (directives: readonly string[]): string =>
  directives.map((directive) => `${directive};`).join(' ');

// 文書は応答の頭を通らずに srcdoc に入るので、制限は文書が <meta> で自分に持つ
export const DOCUMENT_POLICY = toPolicy([
  ...fetchDirectives(ORIGIN_PLACEHOLDER),
  "base-uri 'none'",
  "form-action 'none'",
]);

// 実行ページの応答の頭。最後の sandbox が、実行ページと中の例から origin を奪う
export const runnerPolicy = (site: string): string =>
  toPolicy([
    ...fetchDirectives(site),
    `base-uri ${site}`,
    "form-action 'none'",
    `frame-ancestors ${site}`,
    'sandbox allow-scripts allow-forms',
  ]);
