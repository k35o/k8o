import type { DemoSource } from '@repo/demo-sandbox/source';

// 知らせに載る行き先は、ブラウザが URL に直したもの（https://a.example は https://a.example/）なので、書いた字も
// URL に直して比べる。入れ子のページは origin だけ、data: の URL は種類だけが届く
export const isWritten = (
  what: string,
  { html, css }: Pick<DemoSource, 'html' | 'css'>,
): boolean =>
  `${html}\n${css}`.split(/["'()\s]+/u).some((word) => {
    const url = URL.parse(word);
    return (
      url !== null &&
      (url.href === what || url.origin === what || url.protocol === `${what}:`)
    );
  });
