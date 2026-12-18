import { describe, expect, test } from 'vitest';

import { judgeDatabaseImport } from './database-import-boundary.ts';

const file = (rel: string): string => `/Users/dev/k8o/${rel}`;

describe('judgeDatabaseImport', () => {
  describe('正常系', () => {
    test('features/*/infrastructure からはどのサブパスも import できる', () => {
      expect(
        judgeDatabaseImport(
          file(
            'apps/api/src/features/reading-list/infrastructure/reading-list-repository.ts',
          ),
          '@repo/database',
        ),
      ).toBe('allowed');
      expect(
        judgeDatabaseImport(
          file(
            'apps/api/src/features/reading-list/infrastructure/reading-list-repository.ts',
          ),
          '@repo/database/schema',
        ),
      ).toBe('allowed');
    });

    test('features/*/application からも import できる', () => {
      expect(
        judgeDatabaseImport(
          file('apps/api/src/features/blog/application/blogs.ts'),
          '@repo/database',
        ),
      ).toBe('allowed');
    });

    test('DB パッケージ以外の specifier は対象外', () => {
      expect(
        judgeDatabaseImport(file('apps/main/src/app/page.tsx'), 'react'),
      ).toBeNull();
    });

    test('apps/*/src の外（.storybook や packages）は対象外', () => {
      expect(
        judgeDatabaseImport(
          file('apps/main/.storybook/preview.tsx'),
          '@repo/database',
        ),
      ).toBeNull();
      expect(
        judgeDatabaseImport(
          file('packages/database/drizzle.config.ts'),
          '@repo/database',
        ),
      ).toBeNull();
    });
  });

  describe('異常系', () => {
    test('features の外からの import は禁止', () => {
      expect(
        judgeDatabaseImport(file('apps/api/src/public.ts'), '@repo/database'),
      ).toBe('forbiddenLayer');
    });

    test('features/*/interface からの import は禁止', () => {
      expect(
        judgeDatabaseImport(
          file('apps/api/src/features/blog/interface/routes.ts'),
          '@repo/database',
        ),
      ).toBe('forbiddenLayer');
    });

    test('shared からの import は禁止', () => {
      expect(
        judgeDatabaseImport(
          file('apps/api/src/shared/cache/public-cache-control.ts'),
          '@repo/database',
        ),
      ).toBe('forbiddenLayer');
    });

    test('main は k8o の DB を import しない', () => {
      expect(
        ['@repo/database', '@repo/database/schema'].map((specifier) =>
          judgeDatabaseImport(
            file('apps/main/src/features/blog/infrastructure/blogs.ts'),
            specifier,
          ),
        ),
      ).toStrictEqual(['foreignDatabase', 'foreignDatabase']);
    });
  });

  describe('エッジケース', () => {
    test('@repo/database-xxx のような別パッケージは対象外', () => {
      expect(
        judgeDatabaseImport(
          file('apps/main/src/app/page.tsx'),
          '@repo/database-utils',
        ),
      ).toBeNull();
    });

    test('infrastructure ディレクトリ直下でなくファイル名の一致では許可しない', () => {
      expect(
        judgeDatabaseImport(
          file('apps/api/src/features/blog/infrastructure.ts'),
          '@repo/database',
        ),
      ).toBe('forbiddenLayer');
    });

    test('パスに apps/*/src が複数含まれる場合は最後のセグメントで判定する', () => {
      expect(
        judgeDatabaseImport(
          file(
            'apps/tools/src/fixtures/apps/api/src/features/x/infrastructure/repo.ts',
          ),
          '@repo/database',
        ),
      ).toBe('allowed');
    });

    test('Windows 形式のパス区切りでも判定できる', () => {
      expect(
        judgeDatabaseImport(
          'C:\\dev\\k8o\\apps\\api\\src\\index.ts',
          '@repo/database',
        ),
      ).toBe('forbiddenLayer');
    });
  });
});
