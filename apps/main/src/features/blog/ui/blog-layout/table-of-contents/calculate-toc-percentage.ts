import type { HeadingTree } from '@/features/blog/interface/queries';

import type { TocNode } from './toc-node';

// 並びの全体を 1 としたときの、見出しの始まる位置。子の見出しは、親の幅を子の数で等分した所から始まる
const startOf = (nodes: readonly TocNode[], id: string): number | null => {
  for (const [index, node] of nodes.entries()) {
    const start = node.text === id ? 0 : startOf(node.children ?? [], id);
    if (start !== null) return (index + start) / nodes.length;
  }
  return null;
};

export const calculateTocPercentage = (
  activeId: string,
  headingTree: HeadingTree,
): number => Math.round((startOf(headingTree.children, activeId) ?? 0) * 100);
