// デッキは画面を覆うので、開いているあいだ、下に隠れたサイトのヘッダーやフッターへ Tab や読み上げが移らないよう
// inert にする。<dialog> の showModal() は、html を全画面にしたときに html の下に隠れるので使えない。
// body の直下は、通信が切れた知らせのようにサイトの枠の外で伝えるものなので触らない
export const coverSite = (
  deck: HTMLElement | null,
): (() => void) | undefined => {
  if (deck === null) return undefined;
  const covered: HTMLElement[] = [];
  let layer = deck;
  while (
    layer.parentElement !== null &&
    layer.parentElement !== document.body
  ) {
    const parent = layer.parentElement;
    for (const sibling of parent.children) {
      if (
        sibling !== layer &&
        sibling instanceof HTMLElement &&
        !sibling.inert
      ) {
        sibling.inert = true;
        covered.push(sibling);
      }
    }
    layer = parent;
  }
  return () => {
    for (const element of covered) element.inert = false;
  };
};
