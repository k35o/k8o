import { headingText } from '@repo/mdx-preset/heading';
import type { Root } from 'mdast';

export type HeadingTree = {
  depth: 0;
  children: Array<{
    depth: 1;
    text: string;
    children: Array<{
      depth: 2;
      text: string;
      children: Array<{
        depth: 3;
        text: string;
      }>;
    }>;
  }>;
};

export const getTocTree = (tree: Root): HeadingTree => {
  const headingTree: HeadingTree = {
    depth: 0,
    children: [],
  };
  for (const node of tree.children) {
    if (node.type !== 'heading') {
      continue;
    }
    if (node.depth > 4) {
      continue;
    }
    const text = headingText(node);
    if (text === '') {
      continue;
    }

    if (node.depth === 2) {
      headingTree.children.push({
        depth: 1,
        text,
        children: [],
      });
      continue;
    }
    if (node.depth === 3) {
      const depth1LastTree = headingTree.children.at(-1);
      if (!depth1LastTree) {
        continue;
      }
      depth1LastTree.children.push({
        depth: 2,
        text,
        children: [],
      });
      continue;
    }
    if (node.depth === 4) {
      const depth1LastTree = headingTree.children.at(-1);

      if (!depth1LastTree) {
        continue;
      }

      const depth2LastTree = depth1LastTree.children.at(-1);

      if (!depth2LastTree) {
        continue;
      }

      depth2LastTree.children.push({
        depth: 3,
        text,
      });
    }
  }
  return headingTree;
};
