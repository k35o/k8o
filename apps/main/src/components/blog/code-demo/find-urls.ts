// コードに書いてある URL を、止めたものの知らせに載る字で返す。知らせには、ブラウザが直した URL が # の手前まで届き、
// data: の URL は種類（data）だけが届く
export const findUrls = (...codes: string[]): Set<string> => {
  const words = codes.flatMap((code) => {
    // 閉じていないコメントは、終わりまで続く
    const text = code.replaceAll(/\/\*.*?(?:\*\/|$)/gsu, ' ');
    // 引用符の中の URL には空白と括弧も書けるので、ひとかたまりで読む
    const found = text.matchAll(/(["'])(.*?)(?:\1|$)|[^"'`()\s]+/gmu);
    return Array.from(found, ([word, , quoted = word]) => quoted);
  });
  // 相対の URL は、記事の中で動かす例では記事を、実行ページで動かす例ではサイトの最上位を基準に直る
  const bases = [location.href, location.origin];
  return new Set(
    words.flatMap((word) =>
      bases.flatMap((base) => {
        const url = URL.parse(word, base);
        if (url === null) return [];
        // js の { data: 1 } も URL として読める
        if (url.protocol === 'data:') return word.includes(',') ? ['data'] : [];
        url.hash = '';
        // 記事の CSP が http: を https: に直すので、直してから止めるブラウザがある
        return [url.href, url.href.replace(/^http:/u, 'https:')];
      }),
    ),
  );
};
