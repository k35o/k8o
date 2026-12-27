// 色の付いた1行。className は、行に付いた印
export type CodeLine = {
  text: string;
  className?: string | undefined;
  tokens: ReadonlyArray<{
    content: string;
    style: Readonly<Record<string, string>>;
  }>;
};

// 書き換えたコードに、元のコードの色を写す。前後の変わっていない行は印ごと使い、あいだの行は同じ字の行の色だけを
// 使う。どこにも無い行は地の色にする
export const paintLines = (
  code: string,
  original: readonly CodeLine[],
): CodeLine[] => {
  const texts = code.split('\n');
  const isKept = (index: number): boolean =>
    texts.at(index) === original.at(index)?.text;
  const room = Math.min(texts.length, original.length);
  let head = 0;
  while (head < room && isKept(head)) head += 1;
  let tail = 0;
  while (tail < room - head && isKept(-1 - tail)) tail += 1;
  const tokensByText = new Map(
    original.map(({ text, tokens }) => [text, tokens]),
  );
  return [
    ...original.slice(0, head),
    ...texts.slice(head, texts.length - tail).map((text) => ({
      text,
      tokens: tokensByText.get(text) ?? [{ content: text, style: {} }],
    })),
    ...original.slice(original.length - tail),
  ];
};
