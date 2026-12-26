import { ORIGIN_PLACEHOLDER } from './document-parts.ts';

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
