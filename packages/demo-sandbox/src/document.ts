import { BRIDGE_SCRIPT } from './bridge.ts';
import { DOCUMENT_POLICY } from './csp.ts';

// js は例の JS か、tsx を React ごと束ねた JS
export type DemoSource = { html: string; css: string; js: string };

const assertNotClosing = (code: string, tag: string, name: string): void => {
  if (code.toLowerCase().includes(`</${tag}`)) {
    throw new Error(
      `demo="${name}" の ${tag} に </${tag} を書くと、例の文書の ${tag} がそこで閉じる`,
    );
  }
};

// 例の文書。styles は、どの例にも入れる下地
export const buildDemoDocument = ({
  name,
  styles,
  html,
  css,
  js,
}: DemoSource & { name: string; styles: readonly string[] }): string => {
  assertNotClosing(css, 'style', name);
  assertNotClosing(js, 'script', name);
  return [
    '<!doctype html>',
    '<html lang="ja">',
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${DOCUMENT_POLICY}">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex">',
    `<title>${name}</title>`,
    ...styles.map((style) => `<style>\n${style}\n</style>`),
    ...(css === '' ? [] : [`<style>\n${css}\n</style>`]),
    `<script type="module">\n${BRIDGE_SCRIPT}\n</script>`,
    '</head>',
    '<body>',
    html,
    ...(js === '' ? [] : [`<script type="module">\n${js}\n</script>`]),
    '</body>',
    '</html>',
    '',
  ].join('\n');
};
