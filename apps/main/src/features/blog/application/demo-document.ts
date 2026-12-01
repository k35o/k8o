import { DEMO_MESSAGE } from '@/shared/demo/demo-message';
import { DEMO_META_CONTENT_SECURITY_POLICY } from '@/site/security-headers';

// ?inline だと Lightning CSS を通り、対象のブラウザ次第で light-dark() が書き換わる。配られたままの文字を入れる
import TOKENS_STYLE from '@k8ordo/ui/tokens.css?raw';

// script は例の JS か、tsx を React ごと束ねた JS
export type DemoDocument = {
  name: string;
  html: string;
  css: string;
  script: string;
};

const TEXT_INPUT =
  "input:is(:not([type]), [type='text'], [type='search'], [type='email'], [type='url'], [type='tel'], [type='password'], [type='number'])";

const FOCUS_RING = ['button', TEXT_INPUT, 'select', 'textarea']
  .map((element) => `${element}:focus-visible`)
  .join(', ');

// どの例にも入れる下地。例の固有の見た目は記事のコードに書く。:root の color-scheme は、TOKENS_STYLE が
// @layer base で light に決めるので、レイヤーの外に書いて勝たせる
const BASE_STYLE = `:root {
  color-scheme: light dark;
  accent-color: light-dark(var(--teal-600), var(--teal-400));
}

body {
  margin: 0;
  padding: calc(var(--spacing) * 4);
  font-family: system-ui, sans-serif;
  line-height: var(--line-height-md);
}

/* 例にはサイトの CSS が届かないので、@k8ordo/ui のトークンを文書に入れ、Button（solid・base・md）と
   TextField・Textarea と同じ変数で見た目を書く。story が本物の部品と比べる。Select の矢印は別の
   要素で写せないので、select は箱だけを写して矢印はブラウザのままにする。:where() で詳細度を 0 にし、
   記事のコードに書いた部品の CSS がどれも勝つようにする */
:where(${TEXT_INPUT}, select, textarea) {
  box-sizing: border-box;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 3);
  border: 1px solid var(--color-border-base);
  border-radius: var(--radius-xl);
  background-color: var(--color-bg-base);
  color: inherit;
  font: inherit;
}

:where(${TEXT_INPUT}:read-only, textarea:read-only) {
  background-color: var(--color-bg-subtle);
  cursor: not-allowed;
}

:where(${TEXT_INPUT}:disabled, select:disabled, textarea:disabled) {
  border-color: var(--color-border-mute);
  background-color: var(--color-bg-mute);
  cursor: not-allowed;
}

:where(button) {
  box-sizing: border-box;
  padding: calc(var(--spacing) * 2) calc(var(--spacing) * 4);
  border: 2px solid transparent;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-subtle);
  color: var(--color-fg-base);
  font: inherit;
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-md);
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--easing-out);
}

@media (hover: hover) {
  :where(button:not(:disabled):hover) {
    background-color: var(--color-bg-mute);
  }
}

:where(button:not(:disabled):active) {
  background-color: var(--color-bg-emphasize);
}

:where(button:disabled) {
  cursor: not-allowed;
  opacity: 0.35;
}

:where(${FOCUS_RING}) {
  outline-style: none;
  box-shadow: var(--shadow-ring-info);
}

:where(${FOCUS_RING}):where(:not([aria-invalid='true'])) {
  border-color: transparent;
}

@media (forced-colors: active) {
  :where(${FOCUS_RING}) {
    outline: 2px solid transparent;
    outline-offset: 2px;
  }
}`;

// 記事から配色を受け取り、文書の高さを記事に知らせる。iframe は sandbox で origin を持たず、
// 記事の localStorage も class も読めない
const BRIDGE_SCRIPT = `const host = window.parent;

const reportHeight = () => {
  const height = Math.ceil(document.documentElement.getBoundingClientRect().height);
  host.postMessage({ type: '${DEMO_MESSAGE.height}', height }, '*');
};

addEventListener('message', (event) => {
  if (event.source !== host || event.data?.type !== '${DEMO_MESSAGE.colorScheme}') return;
  const { colorScheme } = event.data;
  if (colorScheme === 'light' || colorScheme === 'dark') {
    document.documentElement.style.colorScheme = colorScheme;
  }
  // 記事の hydrate より先に読み終えると、ready と最初の高さは記事に届かない。記事は聞き始めると
  // 配色を送るので、そのたびに高さを知らせ直す
  reportHeight();
});

new ResizeObserver(reportHeight).observe(document.documentElement);

host.postMessage({ type: '${DEMO_MESSAGE.ready}' }, '*');`;

const assertNotClosing = (code: string, tag: string, name: string): void => {
  if (code.toLowerCase().includes(`</${tag}`)) {
    throw new Error(
      `demo="${name}" の ${tag} に </${tag} を書くと、例の文書の ${tag} がそこで閉じる`,
    );
  }
};

export const buildDemoDocument = (demo: DemoDocument): string => {
  assertNotClosing(demo.css, 'style', demo.name);
  assertNotClosing(demo.script, 'script', demo.name);
  return [
    '<!doctype html>',
    '<html lang="ja">',
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${DEMO_META_CONTENT_SECURITY_POLICY}">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex">',
    `<title>${demo.name}</title>`,
    `<style>\n${TOKENS_STYLE}\n</style>`,
    `<style>\n${BASE_STYLE}\n</style>`,
    ...(demo.css === '' ? [] : [`<style>\n${demo.css}\n</style>`]),
    `<script type="module">\n${BRIDGE_SCRIPT}\n</script>`,
    '</head>',
    '<body>',
    demo.html,
    ...(demo.script === ''
      ? []
      : [`<script type="module">\n${demo.script}\n</script>`]),
    '</body>',
    '</html>',
    '',
  ].join('\n');
};
