import type { Hole, Point } from './gravity.ts';

const HIGHLIGHT = 'black-hole-taken';

/** ページの中の1文字。並びを崩さないよう DOM は書き換えず、ハイライトで透明にして隠す */
export type Letter = {
  node: Text;
  start: number;
  text: string;
  /** 飲み込んだときの node の中身。変わっていれば、もうこの文字ではない */
  data: string;
};

export type Placed = { letter: Letter; rect: DOMRect };

export type Letters = {
  /** 穴の近くにあって、まだ隠していない文字 */
  near: (hole: Hole) => Placed[];
  hide: (letter: Letter) => void;
  show: (letter: Letter) => void;
  /** 今の位置。ページを移るか中身が変わって、もう無いときは null */
  locate: (letter: Letter) => DOMRect | null;
  remove: () => void;
};

// 文字の並びは、開閉や読み込みでいつでも変わる。変化を1つずつ見張らず、この間隔で測り直す
const STALE_AFTER = 400;

const SKIPPED = 'script, style, noscript, textarea, svg';

const center = ({ x, y, width, height }: DOMRect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

// 読み上げのためだけの文字や、横に送って隠れているコードを、紙の外から引っ張り出さない
const isShown = (node: Text, { x, y }: Point, page: Element): boolean => {
  const parent = node.parentElement;
  if (
    parent?.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
    }) !== true
  ) {
    return false;
  }
  for (
    let box: Element | null = parent;
    box !== null && box !== page;
    box = box.parentElement
  ) {
    if (getComputedStyle(box).overflow !== 'visible') {
      const { left, right, top, bottom } = box.getBoundingClientRect();
      if (x < left || x > right || y < top || y > bottom) return false;
    }
  }
  return true;
};

export const createLetters = (page: HTMLElement): Letters => {
  // 隠した文字の印。Range と違い、DOM が変わるたびに直されないので、増えてもページを重くしない
  const marks = new Map<Letter, StaticRange>();
  const taken = new Map<Text, Set<number>>();
  const highlight = new Highlight();
  // 記事の検索や選択の色より、こちらを上に描く
  highlight.priority = 1;
  CSS.highlights.set(HIGHLIGHT, highlight);

  const ruler = document.createRange();
  // 位置は page の左上から測り、スクロールしても測り直さずに済ませる
  let texts: Array<{ node: Text; box: DOMRect }> = [];
  let measuredAt = -Infinity;

  const isAlive = ({ node, data }: Letter): boolean =>
    page.contains(node) && node.data === data;

  const show = (letter: Letter): void => {
    const mark = marks.get(letter);
    if (mark === undefined) return;
    highlight.delete(mark);
    marks.delete(letter);
    taken.get(letter.node)?.delete(letter.start);
  };

  const measure = (origin: DOMRect): void => {
    for (const letter of marks.keys()) {
      if (!isAlive(letter)) show(letter);
    }
    texts = [];
    const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    while (walker.nextNode() !== null) {
      const node = walker.currentNode;
      if (
        node instanceof Text &&
        node.data.trim() !== '' &&
        node.parentElement?.closest(SKIPPED) === null
      ) {
        ruler.selectNodeContents(node);
        const { x, y, width, height } = ruler.getBoundingClientRect();
        if (width > 0) {
          const box = new DOMRect(x - origin.x, y - origin.y, width, height);
          texts.push({ node, box });
        }
      }
    }
  };

  const rectOf = (node: Text, start: number, end: number): DOMRect => {
    ruler.setStart(node, start);
    ruler.setEnd(node, end);
    return ruler.getBoundingClientRect();
  };

  return {
    near: ({ x, y, radius }) => {
      const origin = page.getBoundingClientRect();
      if (performance.now() - measuredAt > STALE_AFTER) {
        measure(origin);
        measuredAt = performance.now();
      }
      const left = x - origin.x;
      const top = y - origin.y;
      const found: Placed[] = [];
      for (const { node, box } of texts) {
        const isFar =
          box.right < left - radius ||
          box.left > left + radius ||
          box.bottom < top - radius ||
          box.top > top + radius;
        if (isFar || !page.contains(node)) continue;
        const { data } = node;
        let start = 0;
        for (const text of data) {
          const end = start + text.length;
          if (text.trim() !== '' && taken.get(node)?.has(start) !== true) {
            const rect = rectOf(node, start, end);
            const at = center(rect);
            if (
              Math.hypot(at.x - x, at.y - y) < radius &&
              isShown(node, at, page)
            ) {
              found.push({ letter: { node, start, text, data }, rect });
            }
          }
          start = end;
        }
      }
      return found;
    },
    hide: (letter) => {
      const { node, start, text } = letter;
      const mark = new StaticRange({
        startContainer: node,
        startOffset: start,
        endContainer: node,
        endOffset: start + text.length,
      });
      highlight.add(mark);
      marks.set(letter, mark);
      const starts = taken.get(node) ?? new Set();
      taken.set(node, starts.add(start));
    },
    show,
    locate: (letter) =>
      isAlive(letter)
        ? rectOf(letter.node, letter.start, letter.start + letter.text.length)
        : null,
    remove: () => {
      CSS.highlights.delete(HIGHLIGHT);
    },
  };
};
