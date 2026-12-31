import { getHighlighter } from './highlighter.ts';
import { COLOR_REPLACEMENTS } from './theme.ts';

export type HighlightedToken = {
  content: string;
  light: string;
  dark: string;
};

// 1 行ずつの、色ごとの字の並びを返す。記事のコードブロックと同じ色を、ライトとダークの組で付ける
export const highlightCode = async (
  code: string,
  lang: string,
): Promise<HighlightedToken[][]> => {
  const highlighter = await getHighlighter();
  const lines = highlighter.codeToTokensWithThemes(code, {
    lang,
    themes: { light: 'one-light', dark: 'plastic' },
    colorReplacements: COLOR_REPLACEMENTS,
  });

  return lines.map((line) => {
    const merged: HighlightedToken[] = [];
    for (const { content, variants } of line) {
      const light = variants['light']?.color;
      const dark = variants['dark']?.color;
      if (light === undefined || dark === undefined) {
        throw new Error(`色の付かない字がある: ${content}`);
      }
      const last = merged.at(-1);
      if (last?.light === light && last.dark === dark) {
        last.content += content;
      } else {
        merged.push({ content, light, dark });
      }
    }
    return merged;
  });
};
