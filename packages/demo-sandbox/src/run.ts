import {
  BETWEEN_CSS_AND_JS,
  joinDocument,
  splitDocument,
} from './document-parts.ts';
import type { DemoSource } from './document-parts.ts';

// 1回ぶんの実行。同じコードで動かし直すときも、新しく作る
export type Run = {
  id: string;
  html: string;
  document: string;
  // 文書の中で js の1行目より前にある行の数
  scriptLine: number;
};

// 書き換えた html と css を、buildDemoDocument が書いた文書に入れる。js は、埋め込む側の CSP がハッシュで許した
// 字のまま動かす
export const prepareRun = (
  document: string,
  { html, css }: Pick<DemoSource, 'html' | 'css'>,
): Run => {
  const parts = splitDocument(document);
  return {
    id: crypto.randomUUID(),
    html,
    document: joinDocument({ ...parts, html, css }),
    scriptLine:
      (parts.beforeCss + css + BETWEEN_CSS_AND_JS).split('\n').length - 1,
  };
};
