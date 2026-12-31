import { describe, expect, test } from 'vitest';

import { judgeFeatureOrder } from './feature-order.ts';

const ORDER = ['activity', 'blog', 'talks'];
const file = (rel: string): string => `/Users/dev/k8o/apps/main/src/${rel}`;

describe('judgeFeatureOrder', () => {
  describe('正常系', () => {
    test('上の feature は、下の feature を読める', () => {
      const from = file('features/blog/application/blogs.ts');
      expect(
        judgeFeatureOrder(from, '@/features/talks/interface/queries', ORDER),
      ).toBeNull();
      expect(
        judgeFeatureOrder(from, '../../talks/interface/queries', ORDER),
      ).toBeNull();
    });

    test('同じ feature の中は、順を決めていなくても読める', () => {
      expect(
        judgeFeatureOrder(
          file('features/tags/ui/tag-chips.tsx'),
          '../interface/queries',
          ORDER,
        ),
      ).toBeNull();
    });

    test('features の外からの import と、features の外の import は対象外', () => {
      expect(
        judgeFeatureOrder(
          file('routes/blog/page.tsx'),
          '@/features/blog/ui/blog-index/blog-index',
          ORDER,
        ),
      ).toBeNull();
      const from = file('features/talks/ui/talk-card.tsx');
      expect(judgeFeatureOrder(from, 'react', ORDER)).toBeNull();
      expect(
        judgeFeatureOrder(from, '@/shared/class-name/cn', ORDER),
      ).toBeNull();
    });

    test('テストと Story は、下から上も読める', () => {
      expect(
        judgeFeatureOrder(
          file('features/talks/ui/talk-card.stories.tsx'),
          '@/features/blog/ui/blog-card/blog-card',
          ORDER,
        ),
      ).toBeNull();
    });
  });

  describe('異常系', () => {
    test('下の feature から上の feature を読むと違反', () => {
      expect(
        judgeFeatureOrder(
          file('features/talks/ui/talk-card.tsx'),
          '@/features/blog/interface/queries',
          ORDER,
        ),
      ).toStrictEqual({ kind: 'reversed', from: 'talks', to: 'blog' });
    });

    test('順を決めていない feature は、読む側でも読まれる側でも違反', () => {
      expect(
        judgeFeatureOrder(
          file('features/tags/ui/tag-content.tsx'),
          '@/features/blog/ui/blog-card/blog-card',
          ORDER,
        ),
      ).toStrictEqual({ kind: 'unlisted', feature: 'tags' });
      expect(
        judgeFeatureOrder(
          file('features/blog/ui/blog-card/blog-card.tsx'),
          '@/features/tags/ui/tag-chips/tag-chips',
          ORDER,
        ),
      ).toStrictEqual({ kind: 'unlisted', feature: 'tags' });
    });
  });
});
