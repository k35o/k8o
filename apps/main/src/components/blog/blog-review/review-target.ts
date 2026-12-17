import type {
  ReviewChange,
  ReviewTarget,
} from '@/features/blog-review/interface/review';

import { renderedLinesOf } from './mdx-text';

const CONTEXT_CHARS = 40;
const EXCERPT_CHARS = 120;
const HEADING_SELECTOR = 'h2, h3, h4, h5, h6';
const ANCHOR_SELECTOR = `p, li, pre, blockquote, figure, dt, dd, ${HEADING_SELECTOR}`;

const CLUE_ATTRIBUTES = {
  img: ['src', 'alt'],
  iframe: ['title', 'src'],
  a: ['href'],
} as const;

const squash = (text: string): string => text.replaceAll(/\s+/gu, ' ').trim();

const excerpt = (text: string, max: number): string => {
  const squashed = squash(text);
  return squashed.length > max ? `${squashed.slice(0, max)}…` : squashed;
};

export const blockOf = (node: Node, root: Element): Element | null => {
  let current: Node | null = node;
  while (current !== null && current.parentNode !== root) {
    current = current.parentNode;
  }
  // 本文の直下には、ブロックのあいだの改行が文字として並ぶ。段落の先頭から選ぶと、範囲はこの改行の終わりから始まるので、続くブロックに含める
  if (current instanceof Text) {
    return current.nextElementSibling;
  }
  return current instanceof Element ? current : null;
};

// 文へのコメントは、長いリストや表の全体ではなく、選んだ文を含む段落や項目のすぐ下に出す
const anchorOf = (node: Node, root: Element): Element | null => {
  const element = node instanceof Element ? node : node.parentElement;
  const near = element?.closest(ANCHOR_SELECTOR);
  return near != null && root.contains(near) ? near : blockOf(node, root);
};

const headingBefore = (block: Element): string | null => {
  let current: Element | null = block;
  while (current !== null) {
    if (current.matches(HEADING_SELECTOR)) {
      return squash(current.textContent);
    }
    current = current.previousElementSibling;
  }
  return null;
};

// root の始まりから境界までの文字数。Range の toString は、textContent と同じく Text の中身をつなぐ
const offsetOf = (root: Element, node: Node, offset: number): number => {
  const before = document.createRange();
  before.setStart(root, 0);
  before.setEnd(node, offset);
  return before.toString().length;
};

const contextOf = (node: Node): 'prose' | 'heading' | 'code' => {
  const element = node instanceof Element ? node : node.parentElement;
  if (element?.closest('pre') != null) {
    return 'code';
  }
  return element?.closest(HEADING_SELECTOR) == null ? 'prose' : 'heading';
};

export const textTargetOf = (
  range: Range,
  root: Element,
): ReviewTarget | null => {
  const block = blockOf(range.startContainer, root);
  if (block === null || !root.contains(range.endContainer)) {
    return null;
  }
  const text = root.textContent;
  const start = offsetOf(root, range.startContainer, range.startOffset);
  const end = offsetOf(root, range.endContainer, range.endOffset);
  const quote = text.slice(start, end);
  if (quote.trim() === '') {
    return null;
  }
  return {
    kind: 'text',
    context: contextOf(range.startContainer),
    quote,
    prefix: text.slice(Math.max(0, start - CONTEXT_CHARS), start),
    suffix: text.slice(end, end + CONTEXT_CHARS),
    heading: headingBefore(block),
  };
};

const cluesOf = (block: Element): string[] =>
  Object.entries(CLUE_ATTRIBUTES).flatMap(([tag, names]) =>
    [
      ...(block.matches(tag) ? [block] : []),
      ...block.querySelectorAll(tag),
    ].flatMap((element) => {
      const attributes = names.flatMap((name) => {
        const value = element.getAttribute(name);
        return value === null ? [] : [`${name}="${excerpt(value, 120)}"`];
      });
      return attributes.length === 0 ? [] : [`${tag} ${attributes.join(' ')}`];
    }),
  );

export const blockTargetOf = (block: Element): ReviewTarget => {
  const clues = cluesOf(block).slice(0, 3);
  const tag = block.tagName.toLowerCase();
  return {
    kind: 'block',
    label: excerpt(
      clues.length === 0 ? tag : `${tag}（${clues.join('、')}）`,
      500,
    ),
    text: excerpt(block.textContent, EXCERPT_CHARS),
    heading: headingBefore(block),
  };
};

const textNodesOf = (root: Element): Text[] => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node instanceof Text) {
      nodes.push(node);
    }
  }
  return nodes;
};

const boundaryAt = (
  nodes: readonly Text[],
  offset: number,
): { node: Text; offset: number } | null => {
  let passed = 0;
  for (const node of nodes) {
    if (offset <= passed + node.length) {
      return { node, offset: offset - passed };
    }
    passed += node.length;
  }
  return null;
};

const rangeOf = (
  nodes: readonly Text[],
  start: number,
  length: number,
): Range | null => {
  const from = boundaryAt(nodes, start);
  const to = boundaryAt(nodes, start + length);
  if (from === null || to === null) {
    return null;
  }
  const range = document.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  return range;
};

const findTextRange = (
  root: Element,
  target: Extract<ReviewTarget, { kind: 'text' }>,
): Range | null => {
  const text = root.textContent;
  const withContext = text.indexOf(
    `${target.prefix}${target.quote}${target.suffix}`,
  );
  const start =
    withContext === -1
      ? text.indexOf(target.quote)
      : withContext + target.prefix.length;
  return start === -1
    ? null
    : rangeOf(textNodesOf(root), start, target.quote.length);
};

const findBlock = (
  root: Element,
  target: Extract<ReviewTarget, { kind: 'block' }>,
): Element | null =>
  [...root.children].find((block) => {
    const candidate = blockTargetOf(block);
    return (
      candidate.kind === 'block' &&
      candidate.label === target.label &&
      candidate.text === target.text
    );
  }) ?? null;

const headingNamed = (root: Element, heading: string): Element | null =>
  [...root.querySelectorAll(HEADING_SELECTOR)].find(
    (element) => squash(element.textContent) === heading,
  ) ?? null;

// 同じ文が記事に何度か出てくるときは、コメントした所の見出しより後を先に探す
const findChangedRanges = (
  root: Element,
  heading: string | null,
  changes: readonly ReviewChange[],
): Range[] => {
  const text = root.textContent;
  const nodes = textNodesOf(root);
  const headingElement = heading === null ? null : headingNamed(root, heading);
  const from = headingElement === null ? 0 : offsetOf(root, headingElement, 0);
  const startOf = (candidate: string): number => {
    const near = text.indexOf(candidate, from);
    return near === -1 ? text.indexOf(candidate) : near;
  };
  return changes.flatMap(({ after }) =>
    renderedLinesOf(after).flatMap((line) => {
      const start = startOf(line);
      const range = start === -1 ? null : rangeOf(nodes, start, line.length);
      return range === null ? [] : [range];
    }),
  );
};

export type ReviewPlace = {
  /** コメントを出す位置の目印にする、記事のブロックの要素 */
  anchor: Element;
  /** 文へのコメントなら選んだ文字列の範囲。元の場所が直されて無くなったら、直したあとの文の範囲 */
  range: Range | null;
  /** false なら直したあとで元の場所も直したあとの文も見つからず、近くの見出しか冒頭を指している */
  found: boolean;
  /** Claude が直したあとの文のうち、今の本文で見つかった範囲 */
  changed: Range[];
};

/** コメントの対象が今の本文のどこにあるか。元の場所が直されて無くなったら、直したあとの文の所にする */
export const placeOf = (
  root: Element,
  target: ReviewTarget,
  changes: readonly ReviewChange[],
): ReviewPlace | null => {
  const changed = findChangedRanges(root, target.heading, changes);
  if (target.kind === 'text') {
    const range = findTextRange(root, target);
    const anchor = range === null ? null : anchorOf(range.startContainer, root);
    if (range !== null && anchor !== null) {
      return { anchor, range, found: true, changed };
    }
  } else {
    const block = findBlock(root, target);
    if (block !== null) {
      return { anchor: block, range: null, found: true, changed };
    }
  }
  const last = changed.at(-1);
  const anchor =
    last === undefined ? null : anchorOf(last.startContainer, root);
  if (last !== undefined && anchor !== null) {
    return { anchor, range: last, found: true, changed };
  }
  const fallback =
    (target.heading === null ? null : headingNamed(root, target.heading)) ??
    root.firstElementChild;
  return fallback === null
    ? null
    : { anchor: fallback, range: null, found: false, changed };
};
