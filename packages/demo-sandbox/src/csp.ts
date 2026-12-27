// 例の文書は origin を持たず、CSP の 'self' は Firefox で埋め込む側の origin に当たらないので、origin そのものを
// 書く。origin は開く場所で違うので、文書はこの値で書き出し、iframe に入れるときに置き換える。置き換え忘れた文書は、
// どこにも当たらないこの値のままで、画像も音源も読まない
export const ORIGIN_PLACEHOLDER = 'https://k8o-demo-origin.invalid';

// 文書は応答の頭を通らずに srcdoc に入るので、制限は文書が <meta> で自分に持つ。blob: の画像は、例が自分で
// 作った画像を描くため
export const DOCUMENT_POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  `img-src ${ORIGIN_PLACEHOLDER} blob:`,
  `media-src ${ORIGIN_PLACEHOLDER}`,
  `font-src ${ORIGIN_PLACEHOLDER}`,
  "base-uri 'none'",
  "form-action 'none'",
]
  .map((directive) => `${directive};`)
  .join(' ');
