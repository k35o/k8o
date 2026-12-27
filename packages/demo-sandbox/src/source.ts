import { splitDocument } from './document-parts.ts';
import type { DemoSource } from './document-parts.ts';

export type { DemoSource } from './document-parts.ts';

// 例の文書に書いてある3つのコード。文書を書くときに替えた字は、替えたまま返す。buildDemoDocument が書いた文書で
// なければ投げる
export const readDemoSource = (document: string): DemoSource => {
  const { html, css, js } = splitDocument(document);
  return { html, css, js };
};
