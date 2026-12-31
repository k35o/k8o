import { REACH } from './gravity.ts';
import type { Hole, Point } from './gravity.ts';
import { paintDisc, paintRing, RINGS } from './lens-map.ts';

const SVG = 'http://www.w3.org/2000/svg';
const MAP_SIZE = 512;

/** 曲げる要素に付ける属性。styles.css が、これの付いた要素に FILTER_ID のフィルターをかける */
const BENT = 'data-black-hole-bent';
const FILTER_ID = 'black-hole-lens';

type Attributes = Record<string, string | number>;

const set = (element: Element, attributes: Attributes): void => {
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
};

const append = <Name extends keyof SVGElementTagNameMap>(
  parent: Element,
  name: Name,
  attributes: Attributes = {},
): SVGElementTagNameMap[Name] => {
  const element = document.createElementNS(SVG, name);
  set(element, attributes);
  parent.append(element);
  return element;
};

const mapUrl = (pixels: Uint8ClampedArray<ArrayBuffer>): string => {
  const canvas = document.createElement('canvas');
  canvas.width = MAP_SIZE;
  canvas.height = MAP_SIZE;
  canvas
    .getContext('2d')
    ?.putImageData(new ImageData(pixels, MAP_SIZE, MAP_SIZE), 0, 0);
  return canvas.toDataURL();
};

export type Lens = {
  /** hole は page の左上から測る。view は page のうち今見えている範囲で、その外は描かない */
  place: (hole: Hole, view: DOMRectInit & Point) => void;
  remove: () => void;
};

/** page の見た目だけを曲げるレンズ。押せる位置や文字の選択は、元の並びのまま残る */
export const createLens = (page: HTMLElement, host: HTMLElement): Lens => {
  const svg = append(host, 'svg', {
    'aria-hidden': 'true',
    width: 0,
    height: 0,
  });
  const filter = append(svg, 'filter', {
    id: FILTER_ID,
    filterUnits: 'userSpaceOnUse',
    primitiveUnits: 'userSpaceOnUse',
    'color-interpolation-filters': 'sRGB',
  });
  const rings = RINGS.map((ring, index) => {
    const map = append(filter, 'feImage', {
      href: mapUrl(paintRing(ring, MAP_SIZE)),
      preserveAspectRatio: 'none',
      result: `map-${index}`,
    });
    const bend = append(filter, 'feDisplacementMap', {
      in: 'SourceGraphic',
      in2: `map-${index}`,
      xChannelSelector: 'R',
      yChannelSelector: 'G',
      result: `bent-${index}`,
    });
    const cut = append(filter, 'feComposite', {
      in: `bent-${index}`,
      in2: `map-${index}`,
      operator: 'in',
      result: `ring-${index}`,
    });
    return { ring, map, bend, cut };
  });
  const disc = append(filter, 'feImage', {
    href: mapUrl(paintDisc(MAP_SIZE)),
    preserveAspectRatio: 'none',
    result: 'disc',
  });
  append(filter, 'feComposite', {
    in: 'SourceGraphic',
    in2: 'disc',
    operator: 'out',
    result: 'around',
  });
  const merge = append(filter, 'feMerge');
  append(merge, 'feMergeNode', { in: 'around' });
  for (const index of rings.keys()) {
    append(merge, 'feMergeNode', { in: `ring-${index}` });
  }

  return {
    place: ({ x, y, radius }, view) => {
      set(filter, { ...view });
      const squareOf = (reach: number): Attributes => ({
        x: x - reach * radius,
        y: y - reach * radius,
        width: 2 * reach * radius,
        height: 2 * reach * radius,
      });
      set(disc, squareOf(REACH));
      for (const { ring, map, bend, cut } of rings) {
        const area = squareOf(ring.outer);
        set(map, area);
        set(bend, { ...area, scale: 2 * ring.most * radius });
        set(cut, area);
      }
      page.setAttribute(BENT, '');
    },
    remove: () => {
      page.removeAttribute(BENT);
      svg.remove();
    },
  };
};
