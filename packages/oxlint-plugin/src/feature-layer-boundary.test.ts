import { describe, expect, test } from 'vitest';

import { judgeFeatureImport } from './feature-layer-boundary.ts';

const file = (rel: string): string => `/Users/dev/k8o/${rel}`;

describe('judgeFeatureImport', () => {
  describe('正常系', () => {
    test('features の外からは interface を import できる', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/routes/talks/page.tsx'),
          '@/features/talks/interface/queries',
        ),
      ).toBeNull();
      expect(
        judgeFeatureImport(
          file('apps/main/src/components/blog/blog-index/blog-index.tsx'),
          '@/features/blog/interface/queries',
        ),
      ).toBeNull();
    });

    test('features の外からは ui を import できる', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/routes/browser-support/page.tsx'),
          '@/features/browser-support/ui/browser-support-index/browser-support-index',
        ),
      ).toBeNull();
    });

    test('ui は、どの feature の ui と interface も import できる', () => {
      const from = file(
        'apps/main/src/features/blog/ui/blog-article/blog-article.tsx',
      );
      expect(judgeFeatureImport(from, '../blog-card/blog-card')).toBeNull();
      expect(judgeFeatureImport(from, '../../interface/queries')).toBeNull();
      expect(
        judgeFeatureImport(
          from,
          '@/features/browser-support/ui/browser-support-status/browser-support-status',
        ),
      ).toBeNull();
      expect(
        judgeFeatureImport(
          from,
          '@/features/browser-support/interface/queries',
        ),
      ).toBeNull();
    });

    test('同じ feature の interface は application を import できる', () => {
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/interface/public-routes.ts'),
          '../application/list-blogs',
        ),
      ).toBeNull();
    });

    test('同じ feature の application は infrastructure を import できる', () => {
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/application/list-blogs.ts'),
          '../infrastructure/blog-repository',
        ),
      ).toBeNull();
    });

    test('同じ feature の infrastructure どうしは import できる', () => {
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/infrastructure/view-repository.ts'),
          './blog-repository',
        ),
      ).toBeNull();
    });

    test('別の feature の interface と application は import できる', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/features/talks/application/talks.ts'),
          '@/features/tags/application/tags',
        ),
      ).toBeNull();
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/overview/interface/get-overview.ts'),
          '../../browser-support/interface/queries',
        ),
      ).toBeNull();
    });

    test('features を指さない specifier は対象外', () => {
      expect(
        judgeFeatureImport(file('apps/main/src/routes/page.tsx'), 'react'),
      ).toBeNull();
      expect(
        judgeFeatureImport(
          file('apps/main/src/routes/page.tsx'),
          '@/shared/api/public-api',
        ),
      ).toBeNull();
    });

    test('apps/*/src の外は対象外', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/.storybook/preview.tsx'),
          '../src/features/blog/application/blogs',
        ),
      ).toBeNull();
    });

    test('テストと Story は、差し替えや fixture のためにどの層も import できる', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/features/talks/interface/queries.test.ts'),
          '@/features/tags/infrastructure/tag-repository',
        ),
      ).toBeNull();
      expect(
        judgeFeatureImport(
          file('apps/main/src/components/blog/blog-card/blog-card.stories.tsx'),
          '@/features/blog/application/blogs',
        ),
      ).toBeNull();
    });
  });

  describe('異常系', () => {
    test('features の外から application を import すると違反', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/routes/talks/page.tsx'),
          '@/features/talks/application/talks',
        ),
      ).toBe('outsideInnerLayer');
    });

    test('features の外から infrastructure を import すると違反', () => {
      expect(
        judgeFeatureImport(
          file('apps/api/src/public.ts'),
          './features/blog/infrastructure/blog-repository',
        ),
      ).toBe('outsideInnerLayer');
    });

    test('shared も features の外として扱う', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/shared/site/tag-contents.ts'),
          '@/features/blog/application/blogs',
        ),
      ).toBe('outsideInnerLayer');
    });

    test('ui から application と infrastructure を import すると違反', () => {
      const from = file('apps/main/src/features/blog/ui/blog-card.tsx');
      expect(judgeFeatureImport(from, '../application/blogs')).toBe(
        'uiToInnerLayer',
      );
      expect(
        judgeFeatureImport(from, '@/features/tags/infrastructure/tags'),
      ).toBe('uiToInnerLayer');
    });

    test('ui より内側の層から ui を import すると違反', () => {
      for (const layer of ['interface', 'application', 'infrastructure']) {
        const from = file(`apps/main/src/features/blog/${layer}/blogs.ts`);
        expect(judgeFeatureImport(from, '../ui/blog-card')).toBe(
          'innerLayerToUi',
        );
        expect(judgeFeatureImport(from, '@/features/tags/ui/tag-chips')).toBe(
          'innerLayerToUi',
        );
      }
    });

    test('同じ feature の interface から infrastructure を import すると違反', () => {
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/interface/public-routes.ts'),
          '../infrastructure/blog-repository',
        ),
      ).toBe('interfaceToInfrastructure');
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/interface/public-routes.ts'),
          '@/features/blog/infrastructure/blog-repository',
        ),
      ).toBe('interfaceToInfrastructure');
    });

    test('別の feature の infrastructure を import すると違反', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/features/talks/application/talks.ts'),
          '@/features/tags/infrastructure/tag-repository',
        ),
      ).toBe('crossFeatureInfrastructure');
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/overview/interface/get-overview.ts'),
          '../../browser-support/infrastructure/browser-support-repository',
        ),
      ).toBe('crossFeatureInfrastructure');
    });

    test('infrastructure から application と interface を import すると違反', () => {
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/infrastructure/blog-repository.ts'),
          '../application/blog-stats',
        ),
      ).toBe('infrastructureToUpperLayer');
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/infrastructure/blog-repository.ts'),
          '../interface/public-routes',
        ),
      ).toBe('infrastructureToUpperLayer');
      expect(
        judgeFeatureImport(
          file(
            'apps/main/src/features/talks/infrastructure/talk-repository.ts',
          ),
          '@/features/tags/application/tags',
        ),
      ).toBe('infrastructureToUpperLayer');
    });

    test('同じ feature の application から interface を import すると違反', () => {
      expect(
        judgeFeatureImport(
          file('apps/api/src/features/blog/application/list-blogs.ts'),
          '../interface/public-routes',
        ),
      ).toBe('applicationToInterface');
    });
  });

  describe('エッジケース', () => {
    test('feature の直下のファイル（層の外）は、features の外と同じ扱い', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/features/talks/index.ts'),
          './application/talks',
        ),
      ).toBe('outsideInnerLayer');
    });

    test('層のディレクトリそのものを指す specifier も判定する', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/routes/page.tsx'),
          '@/features/talks/application',
        ),
      ).toBe('outsideInnerLayer');
    });

    test('src の外へ出る相対 specifier は対象外', () => {
      expect(
        judgeFeatureImport(
          file('apps/main/src/color-scheme.ts'),
          '../features/talks/application/talks',
        ),
      ).toBeNull();
    });
  });
});
