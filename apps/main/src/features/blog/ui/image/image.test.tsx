import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Image } from './image';

const imgOf = (element: ReactElement): Record<string, string> => {
  const [, attributes = ''] =
    /<img([^>]*)\/>/u.exec(renderToStaticMarkup(element)) ?? [];
  return Object.fromEntries(
    [...attributes.matchAll(/([\w-]+)="([^"]*)"/gu)].map(
      ([, name = '', value = '']) => [name, value],
    ),
  );
};

const wide = {
  src: '/assets/wide.avif',
  srcSet:
    '/assets/wide-640w.avif 640w, /assets/wide-960w.avif 960w, /assets/wide.avif 1794w',
  width: 1794,
  height: 628,
};

const small = {
  src: '/assets/small.avif',
  srcSet: undefined,
  width: 598,
  height: 1594,
};

describe('Image', () => {
  describe('正常系', () => {
    it('import した画像の版と実寸を書く', () => {
      expect(imgOf(<Image alt="" src={wide} />)).toMatchObject({
        src: '/assets/wide.avif',
        srcSet:
          '/assets/wide-640w.avif 640w, /assets/wide-960w.avif 960w, /assets/wide.avif 1794w',
        width: '1794',
        height: '628',
      });
    });

    it('width を渡すと、縦横比を保った高さで描く', () => {
      expect(imgOf(<Image alt="" src={wide} width={897} />)).toMatchObject({
        width: '897',
        height: '314',
      });
    });

    it('lazy の画像は、描いた幅で版を選ばせる', () => {
      const img = imgOf(<Image alt="" src={wide} />);

      expect(img['loading']).toBe('lazy');
      expect(img['sizes']).toMatch(/^auto, /u);
    });

    it('lazy でない画像は、列の幅で版を選ばせる', () => {
      expect(
        imgOf(<Image alt="" loading="eager" src={wide} />)['sizes'],
      ).not.toMatch(/auto/u);
    });
  });

  describe('エッジケース', () => {
    it('版の無い画像は、srcset と sizes を書かない', () => {
      const img = imgOf(<Image alt="" src={small} />);

      expect(img['srcSet']).toBeUndefined();
      expect(img['sizes']).toBeUndefined();
    });
  });
});
