import { describe, expect, it } from 'vitest';

import type { TagSummary } from '@/features/tags/interface/queries';

import { orderTags } from './order-tags';

const createTag = (
  id: number,
  name: string,
  blogCount: number,
  talkCount = 0,
): TagSummary => ({ id, name, blogCount, talkCount });

describe('orderTags', () => {
  it('記事とトークの件数を足した数を件数にする', () => {
    expect(orderTags([createTag(1, 'React', 5, 1)])).toStrictEqual([
      { id: 1, name: 'React', count: 6 },
    ]);
  });

  it('件数の多い順に並べ、同じ件数なら名前の順に並べる', () => {
    const result = orderTags([
      createTag(1, 'scroll', 4),
      createTag(2, 'JavaScript', 44),
      createTag(3, 'CSS', 33),
      createTag(4, 'a11y', 4),
    ]);

    expect(result.map((tag) => tag.name)).toStrictEqual([
      'JavaScript',
      'CSS',
      'a11y',
      'scroll',
    ]);
  });

  it('名前は大文字と小文字を区別せずに並べる', () => {
    const result = orderTags([
      createTag(1, 'color', 1),
      createTag(2, 'CSP', 1),
      createTag(3, 'abs', 1),
    ]);

    expect(result.map((tag) => tag.name)).toStrictEqual([
      'abs',
      'color',
      'CSP',
    ]);
  });

  it('記号で始まる名前は、記号を除いた名前の位置に並べる', () => {
    const result = orderTags([
      createTag(1, 'Vite', 1),
      createTag(2, '@types/react', 1),
      createTag(3, ':open', 1),
      createTag(4, 'abs', 1),
    ]);

    expect(result.map((tag) => tag.name)).toStrictEqual([
      'abs',
      ':open',
      '@types/react',
      'Vite',
    ]);
  });

  it('記事にもトークにも付いていないタグは出さない', () => {
    const result = orderTags([
      createTag(1, 'unused', 0),
      createTag(2, 'CSS', 1),
    ]);

    expect(result.map((tag) => tag.name)).toStrictEqual(['CSS']);
  });
});
