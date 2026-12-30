import rehypeShikiFromHighlighter from '@shikijs/rehype/core';
import type { Nodes, Root } from 'hast';
import { isSpecialLang } from 'shiki/core';
import type { Transformer } from 'unified';

import { groupAdjacentCodeBlocks } from './group.ts';
import { getHighlighter } from './highlighter.ts';
import { COLOR_REPLACEMENTS } from './theme.ts';
import { annotateTransformer } from './transformer.ts';

const LANGUAGE_CLASS = 'language-';

const languagesOf = (node: Nodes): string[] => {
  if (!('children' in node)) return [];
  const isPre = node.type === 'element' && node.tagName === 'pre';
  return node.children.flatMap((child) => {
    if (!isPre || child.type !== 'element' || child.tagName !== 'code') {
      return languagesOf(child);
    }
    const { className } = child.properties;
    return Array.isArray(className)
      ? className
          .map(String)
          .filter((name) => name.startsWith(LANGUAGE_CLASS))
          .map((name) => name.slice(LANGUAGE_CLASS.length))
      : [];
  });
};

// @shikijs/rehype は、読み込んでいない言語のブロックを、色も注釈も付けずに黙って通す
const assertLoaded = (tree: Root, loaded: readonly string[]): void => {
  const unknown = languagesOf(tree).find(
    (lang) => !isSpecialLang(lang) && !loaded.includes(lang),
  );
  if (unknown !== undefined) {
    throw new Error(
      `コードブロックの言語 ${unknown} を読み込んでいない。綴りを確かめ、使うなら packages/code-highlight/src/highlighter.ts の LANGUAGES に足す`,
    );
  }
};

// ライトは one-light、ダークは従来の plastic。インラインstyleにはライト色を出し、
// ダーク側は annotate.css のダークの規則が --shiki-dark 変数で上書きする
const rehypeCodeHighlight = (): Transformer<Root> => async (tree, file) => {
  const highlighter = await getHighlighter();
  assertLoaded(tree, highlighter.getLoadedLanguages());
  const highlight = rehypeShikiFromHighlighter(highlighter, {
    themes: {
      dark: 'plastic',
      light: 'one-light',
    },
    defaultColor: 'light',
    colorReplacements: COLOR_REPLACEMENTS,
    transformers: [annotateTransformer()],
  });
  await highlight(tree, file, () => undefined);
  groupAdjacentCodeBlocks(tree);
};

export default rehypeCodeHighlight;
