import type { ThemedToken } from 'shiki/core';

import { getHighlighter } from './highlighter.ts';
import { COLOR_REPLACEMENTS } from './theme.ts';

export type HighlightedCode = {
  tokens: ThemedToken[][];
  fg: string;
};

export const highlightCode = async (
  code: string,
  lang: string,
): Promise<HighlightedCode> => {
  const highlighter = await getHighlighter();
  const result = highlighter.codeToTokens(code, {
    lang,
    theme: 'plastic',
    colorReplacements: COLOR_REPLACEMENTS,
  });

  return {
    tokens: result.tokens,
    fg: result.fg ?? '#a9b2c3',
  };
};
