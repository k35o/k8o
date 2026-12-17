import type { Nodes } from 'mdast';

import { mdxParser } from '@/shared/mdx/mdx-tree';

// 数式と式は、描いた文字が書いた文字と違うので入れない
const renderedTextOf = (node: Nodes): string => {
  if (node.type === 'text' || node.type === 'inlineCode') {
    return node.value;
  }
  if (node.type === 'break') {
    return '\n';
  }
  return 'children' in node ? node.children.map(renderedTextOf).join('') : '';
};

const blockTextsOf = (node: Nodes): string[] => {
  if (node.type === 'paragraph' || node.type === 'heading') {
    return [renderedTextOf(node)];
  }
  if (node.type === 'code') {
    return [node.value];
  }
  return 'children' in node ? node.children.flatMap(blockTextsOf) : [];
};

const blocksOf = (mdx: string): string[] => {
  try {
    return blockTextsOf(mdxParser.parse(mdx));
  } catch {
    // 部品の途中で切った抜粋は、閉じていないタグで読めないので、書いたままの行で探す
    return [mdx];
  }
};

/** MDX の抜粋を、本文に描かれる文字の行に分ける */
export const renderedLinesOf = (mdx: string): string[] =>
  blocksOf(mdx)
    .flatMap((block) => block.split('\n'))
    .map((line) => line.trim())
    .filter((line) => line !== '');
