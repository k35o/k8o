import { codeToTokens } from 'shiki';
import type { BundledLanguage, ThemedToken } from 'shiki';

import { COLOR_REPLACEMENTS } from './theme.ts';

export type HighlightedCode = {
  tokens: ThemedToken[][];
  fg: string;
};

export const highlightCode = async (
  code: string,
  lang: string,
): Promise<HighlightedCode> => {
  const result = await codeToTokens(code, {
    lang: lang as BundledLanguage,
    theme: 'plastic',
    colorReplacements: COLOR_REPLACEMENTS,
  }).catch(() =>
    codeToTokens(code, {
      lang: 'text',
      theme: 'plastic',
      colorReplacements: COLOR_REPLACEMENTS,
    }),
  );

  return {
    tokens: result.tokens,
    fg: result.fg ?? '#a9b2c3',
  };
};
