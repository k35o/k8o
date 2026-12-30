import type { Heading, Root } from 'mdast';
import { describe, expect, it } from 'vitest';

import remarkHeadingId, { headingText } from './heading.ts';

const heading = (...children: Heading['children']): Heading => ({
  type: 'heading',
  depth: 2,
  children,
});

const dataOf = (node: Heading): Heading['data'] => {
  const tree: Root = { type: 'root', children: [node] };
  remarkHeadingId()(tree);
  return node.data;
};

describe('remarkHeadingId', () => {
  describe('正常系', () => {
    it('インラインコードや強調を含む見出しは、全文をつないだ文字を id に付ける', () => {
      const node = heading(
        { type: 'inlineCode', value: 'source' },
        { type: 'text', value: 'に' },
        { type: 'strong', children: [{ type: 'text', value: '何が' }] },
        { type: 'text', value: '入るか' },
      );

      expect(dataOf(node)).toStrictEqual({
        hProperties: { id: 'sourceに何が入るか' },
      });
    });

    it('目次が使う headingText と同じ文字を付ける', () => {
      const node = heading({ type: 'text', value: 'はじめに' });

      expect(dataOf(node)).toStrictEqual({
        hProperties: { id: headingText(node) },
      });
    });
  });

  describe('エッジケース', () => {
    it('文字の無い見出しには付けない', () => {
      expect(dataOf(heading())).toBeUndefined();
    });
  });
});
