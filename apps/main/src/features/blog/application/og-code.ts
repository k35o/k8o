import { parseAnnotations } from '@repo/code-highlight/parser';
import type { Root } from 'mdast';

import { readArticle } from './article';

export type BlogOgCode = {
  lang: string;
  code: string;
};

export const findOgCode = (tree: Root): BlogOgCode | null => {
  for (const node of tree.children) {
    if (node.type !== 'code') {
      continue;
    }
    const { code, annotations } = parseAnnotations(node.value);
    const isOgTarget = annotations.some((lineAnnotations) =>
      lineAnnotations.some((annotation) => annotation.type === 'og'),
    );
    if (isOgTarget) {
      const visibleCode = code
        .split('\n')
        .filter(
          (_, index) =>
            !annotations[index]?.some(
              (annotation) => annotation.type === 'fold',
            ),
        )
        .join('\n');
      return { lang: node.lang ?? 'text', code: visibleCode };
    }
  }

  return null;
};

export const getBlogOgCode = async (slug: string): Promise<BlogOgCode | null> =>
  findOgCode((await readArticle(slug)).tree);
