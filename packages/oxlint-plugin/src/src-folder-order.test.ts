import { describe, expect, test } from 'vitest';

import { judgeSrcFolderOrder } from './src-folder-order.ts';

const file = (rel: string): string => `/Users/dev/k8o/apps/main/src/${rel}`;

describe('judgeSrcFolderOrder', () => {
  describe('正常系', () => {
    test.each([
      ['routes/layout.tsx', '@/layout/global-layout/global-layout'],
      ['routes/llms.txt/route.ts', '@/features/home/interface/llms-content'],
      [
        'layout/global-layout/global-layout.tsx',
        '@/features/browser-support/interface/queries',
      ],
      ['features/blog/ui/blog-card.tsx', '@/components/dock/dock-menu'],
      ['components/og-image/og-frame.tsx', '../../shared/og/og-assets'],
    ])('上のフォルダの %s は、下のフォルダの %s を読める', (from, to) => {
      expect(judgeSrcFolderOrder(file(from), to)).toBeNull();
    });

    test('同じフォルダの中は読める', () => {
      expect(
        judgeSrcFolderOrder(
          file('components/json-ld/json-ld.tsx'),
          '../error-boundary/error-boundary',
        ),
      ).toBeNull();
    });

    test('順に無いフォルダとパッケージは対象外', () => {
      const from = file('shared/site/json-ld.ts');
      expect(judgeSrcFolderOrder(from, 'react')).toBeNull();
      expect(judgeSrcFolderOrder(from, '@/fonts')).toBeNull();
      expect(
        judgeSrcFolderOrder(
          file('build-config/blog-review-api.ts'),
          '../features/blog-review/interface/review.ts',
        ),
      ).toBeNull();
    });

    test('テストと Story は、下から上も読める', () => {
      expect(
        judgeSrcFolderOrder(
          file('features/talks/ui/slide-deck.stories.tsx'),
          '@/layout/global-layout/global-layout',
        ),
      ).toBeNull();
    });
  });

  describe('異常系', () => {
    test.each([
      [
        'features/blog/ui/table-of-contents.tsx',
        '@/layout/global-layout/site-dock/site-dock',
        { from: 'features', to: 'layout' },
      ],
      [
        'components/activity-feed/activity-feed.tsx',
        '../../features/activity/interface/queries',
        { from: 'components', to: 'features' },
      ],
      [
        'shared/site/llms-content.ts',
        '@/features/blog/interface/queries',
        { from: 'shared', to: 'features' },
      ],
      [
        'layout/global-layout/global-layout.tsx',
        '@/routes/layout',
        { from: 'layout', to: 'routes' },
      ],
    ])(
      '下のフォルダの %s から上のフォルダの %s を読むと違反',
      (from, to, violation) => {
        expect(judgeSrcFolderOrder(file(from), to)).toStrictEqual(violation);
      },
    );
  });
});
