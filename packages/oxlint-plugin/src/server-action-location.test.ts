import { describe, expect, test } from 'vitest';

import { isServerActionHome } from './server-action-location.ts';

const file = (rel: string): string => `/Users/dev/k8o/${rel}`;

describe('isServerActionHome', () => {
  describe('正常系', () => {
    test('features/*/interface のファイルは Server Actions を置ける', () => {
      expect(
        isServerActionHome(
          file('apps/ai/src/features/artifacts/interface/actions.ts'),
        ),
      ).toBe(true);
    });
  });

  describe('異常系', () => {
    test('application・infrastructure・app・shared には置けない', () => {
      expect(
        [
          'apps/ai/src/features/artifacts/application/actions.ts',
          'apps/ai/src/features/artifacts/infrastructure/actions.ts',
          'apps/ai/src/app/(authenticated)/chat/page.tsx',
          'apps/ai/src/shared/auth/actions.ts',
        ].filter((rel) => isServerActionHome(file(rel))),
      ).toStrictEqual([]);
    });
  });

  describe('エッジケース', () => {
    test('interface という名前の feature の application は interface 扱いにしない', () => {
      expect(
        isServerActionHome(
          file('apps/ai/src/features/interface/application/a.ts'),
        ),
      ).toBe(false);
    });
  });
});
