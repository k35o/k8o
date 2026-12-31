import { ORIGIN_PLACEHOLDER, splitDocument } from '../document-parts.ts';
import type { DemoSource } from '../document-parts.ts';

export type { DemoSource } from '../document-parts.ts';

// 例の文書に書いてある html と css と、js を読む URL（js の無い例では undefined）。文書を書くときに替えた字は、替えたまま
// 返す。buildDemoDocument が書いた文書でなければ投げる
export const readDemoSource = (
  document: string,
): Omit<DemoSource, 'js'> & { scriptUrl: string | undefined } => {
  const { html, css, script } = splitDocument(document);
  return {
    html,
    css,
    scriptUrl: / src="(?<url>[^"]*)"/u
      .exec(script)
      ?.groups?.['url']?.replace(ORIGIN_PLACEHOLDER, location.origin),
  };
};
