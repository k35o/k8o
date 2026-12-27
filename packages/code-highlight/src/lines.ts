type HighlightedLine = {
  text: string;
  // 行と注釈の印の class
  className: string;
  // 写すのは2つの配色の色だけにする。斜体と太字は字の幅を変えるので、重ねた入力欄の字とずれる
  tokens: Array<{
    content: string;
    style: { color: string; '--shiki-dark': string };
  }>;
};

// 描いたコードの、色の付いた行。注釈のコールアウトの行はコードではないので除く
export const readLines = (code: Element): HighlightedLine[] =>
  Array.from(
    code.querySelectorAll('.line:not(.code-annotate-callout-line)'),
    (line) => ({
      text: line.textContent,
      className: line.className,
      tokens: Array.from(
        line.querySelectorAll<HTMLElement>(':scope > span'),
        ({ textContent, style }) => ({
          content: textContent,
          style: {
            color: style.color,
            '--shiki-dark': style.getPropertyValue('--shiki-dark'),
          },
        }),
      ),
    }),
  );
