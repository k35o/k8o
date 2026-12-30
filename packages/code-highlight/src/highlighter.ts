import { createHighlighterCore } from 'shiki/core';
import type { HighlighterCore } from 'shiki/core';
import { createOnigurumaEngine } from 'shiki/engine/oniguruma';

// 記事とスライドのコードブロックに書ける言語。shiki の全部入りの束を使うと、使わない
// 言語の文法も読み、ビルドが何秒も延びるので、使う言語だけを挙げる。js・sh・yml・md のような別名は、文法が自分で持つ
const LANGUAGES = [
  () => import('shiki/langs/cpp.mjs'),
  () => import('shiki/langs/css.mjs'),
  () => import('shiki/langs/glsl.mjs'),
  () => import('shiki/langs/html.mjs'),
  () => import('shiki/langs/http.mjs'),
  () => import('shiki/langs/javascript.mjs'),
  () => import('shiki/langs/json.mjs'),
  () => import('shiki/langs/jsx.mjs'),
  () => import('shiki/langs/markdown.mjs'),
  () => import('shiki/langs/shellscript.mjs'),
  () => import('shiki/langs/tsx.mjs'),
  () => import('shiki/langs/typescript.mjs'),
  () => import('shiki/langs/wasm.mjs'),
  () => import('shiki/langs/wgsl.mjs'),
  () => import('shiki/langs/yaml.mjs'),
];

const THEMES = [
  () => import('shiki/themes/one-light.mjs'),
  () => import('shiki/themes/plastic.mjs'),
];

let highlighter: Promise<HighlighterCore> | undefined;

// 記事の rehype と OG の絵が、同じ 1 つを使う
export const getHighlighter = (): Promise<HighlighterCore> => {
  highlighter ??= createHighlighterCore({
    langs: LANGUAGES.map((load) => load()),
    themes: THEMES.map((load) => load()),
    engine: createOnigurumaEngine(import('shiki/wasm')),
  });
  return highlighter;
};
