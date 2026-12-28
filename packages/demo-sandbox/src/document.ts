import { BRIDGE_SCRIPT, EDIT_BRIDGE_SCRIPT } from './bridge.ts';
import { DOCUMENT_POLICY } from './csp.ts';
import {
  BETWEEN_CSS_AND_JS,
  CSS_START,
  escapeForScript,
  joinDocument,
} from './document-parts.ts';
import type { DemoSource } from './document-parts.ts';

// 例の文書に書く inline の script の中身。例の文書は埋め込む側の CSP を引き継ぐので、埋め込む側は、この字の
// ハッシュを script-src に書く
export const demoScripts = (js: string): string[] =>
  [EDIT_BRIDGE_SCRIPT, BRIDGE_SCRIPT, escapeForScript(js)].map(
    (script) => `\n${script}\n`,
  );

// 例の文書。styles は、どの例にも入れる下地
export const buildDemoDocument = ({
  name,
  styles,
  ...source
}: DemoSource & { name: string; styles: readonly string[] }): string =>
  joinDocument({
    ...source,
    beforeCss: [
      '<!doctype html>',
      '<html lang="ja">',
      '<head>',
      '<meta charset="utf-8">',
      `<meta http-equiv="Content-Security-Policy" content="${DOCUMENT_POLICY}">`,
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<meta name="robots" content="noindex">',
      `<title>${name}</title>`,
      ...styles.map((style) => `<style>\n${style}\n</style>`),
      `<script>\n${EDIT_BRIDGE_SCRIPT}\n</script>`,
      `<script type="module">\n${BRIDGE_SCRIPT}\n</script>`,
      CSS_START,
    ].join('\n'),
    beforeJs: BETWEEN_CSS_AND_JS,
  });
