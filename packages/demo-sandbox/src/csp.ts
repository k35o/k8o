import { DEMO_ASSETS } from './assets.ts';
import { ORIGIN_PLACEHOLDER } from './document-parts.ts';

// 実行ページの中の例には、応答の頭と文書の <meta> の両方が効き、使えるのは両方が許すものだけになる。script のほかは
// 1つの列から作り、片方にだけ足した許可を残さない。blob: の画像は、例が自分で作った画像を描くため
const fetchDirectives = (site: string, scripts: string): string[] => [
  "default-src 'none'",
  `script-src ${scripts}`,
  // 書かないと script-src に倒れ、応答の頭だけでは data: の worker が止まらない
  "worker-src 'none'",
  "style-src 'unsafe-inline'",
  `img-src ${site}${DEMO_ASSETS} blob:`,
  `media-src ${site}${DEMO_ASSETS}`,
  `font-src ${site}${DEMO_ASSETS}`,
];

const toPolicy = (directives: readonly string[]): string =>
  directives.map((directive) => `${directive};`).join(' ');

// 文書は応答の頭を通らずに srcdoc に入るので、制限は文書が <meta> で自分に持つ。scripts は、文書が読む script の URL
export const documentPolicy = (scripts: readonly string[]): string =>
  toPolicy([
    ...fetchDirectives(
      ORIGIN_PLACEHOLDER,
      ["'unsafe-inline'", ...scripts].join(' '),
    ),
    "base-uri 'none'",
    "form-action 'none'",
  ]);

// 実行ページの応答の頭。最後の sandbox が、実行ページと中の例から origin を奪う。data: の script は、書き換えた js を
// 読ませるため。動かす文書の <meta> は、run.ts が nonce を付けた script しか許さない
export const runnerPolicy = (site: string): string =>
  toPolicy([
    ...fetchDirectives(site, "'unsafe-inline' data:"),
    `base-uri ${site}`,
    "form-action 'none'",
    `frame-ancestors ${site}`,
    'sandbox allow-scripts allow-forms',
  ]);
