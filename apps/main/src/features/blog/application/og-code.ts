import { readFile } from 'node:fs/promises';

import { parseAnnotations } from '@repo/code-highlight/parser';
import remarkPreset from '@repo/mdx-preset/remark';
import { remark } from 'remark';

import { blogPath } from './path';

export type BlogOgCode = {
  lang: string;
  code: string;
};

export const findOgCode = (content: string): BlogOgCode | null => {
  const tree = remark().use(remarkPreset).parse(content);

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
  findOgCode(await readFile(blogPath(slug), 'utf-8'));
