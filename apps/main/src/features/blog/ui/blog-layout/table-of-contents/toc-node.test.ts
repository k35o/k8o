import { describe, expect, it } from 'vitest';

import { hasHeading, isLongToc } from './toc-node';
import type { TocNode } from './toc-node';

const leaves = (count: number): TocNode[] =>
  Array.from({ length: count }, (_, index) => ({ text: `見出し${index}` }));

describe('hasHeading', () => {
  const nodes: TocNode[] = [
    {
      text: 'CSS',
      children: [{ text: '文字', children: [{ text: 'text-box' }] }],
    },
  ];

  it('入れ子の見出しも見つける', () => {
    expect(hasHeading(nodes, 'text-box')).toBe(true);
  });

  it('もくじに無い見出しは見つからない', () => {
    expect(hasHeading(nodes, 'JavaScript')).toBe(false);
  });
});

describe('isLongToc', () => {
  it('見出しが49個なら長くない', () => {
    expect(isLongToc(leaves(49))).toBe(false);
  });

  it('入れ子を合わせて50個なら長い', () => {
    expect(isLongToc([{ text: 'CSS', children: leaves(49) }])).toBe(true);
  });
});
