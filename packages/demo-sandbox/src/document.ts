import { documentPolicy } from './csp.ts';
import {
  CSS_START,
  joinDocument,
  ORIGIN_PLACEHOLDER,
} from './document-parts.ts';
import type { DemoSource } from './document-parts.ts';
import { BRIDGE_SCRIPT, EDIT_BRIDGE_SCRIPT } from './in-demo/bridge.ts';

const inline = (script: string): string => `\n${script}\n`;

// どの例の文書にも書く inline の script の中身。例の文書は埋め込む側の CSP を引き継ぐので、埋め込む側は、この字の
// ハッシュを script-src に書く
export const DOCUMENT_SCRIPTS: readonly string[] = [
  EDIT_BRIDGE_SCRIPT,
  BRIDGE_SCRIPT,
].map(inline);

// 例の文書。styles は、どの例にも入れる下地。例の js は、埋め込むサイトの scriptPath から読む。文書に直に書くと、
// 埋め込む側の CSP に、例の数だけハッシュが要る。例は origin を持たないので、サイトは scriptPath を CORS で読ませる
export const buildDemoDocument = ({
  name,
  styles,
  html,
  css,
  scriptPath,
}: Omit<DemoSource, 'js'> & {
  name: string;
  styles: readonly string[];
  scriptPath: string | undefined;
}): string => {
  const scripts =
    scriptPath === undefined ? [] : [`${ORIGIN_PLACEHOLDER}${scriptPath}`];
  return joinDocument({
    beforeCss: [
      '<!doctype html>',
      '<html lang="ja">',
      '<head>',
      '<meta charset="utf-8">',
      `<meta http-equiv="Content-Security-Policy" content="${documentPolicy(scripts)}">`,
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<meta name="robots" content="noindex">',
      `<title>${name}</title>`,
      ...styles.map((style) => `<style>\n${style}\n</style>`),
      `<script>${inline(EDIT_BRIDGE_SCRIPT)}</script>`,
      `<script type="module">${inline(BRIDGE_SCRIPT)}</script>`,
      CSS_START,
    ].join('\n'),
    css,
    script: scripts
      .map((url) => `<script type="module" src="${url}"></script>`)
      .join(''),
    html,
  });
};
