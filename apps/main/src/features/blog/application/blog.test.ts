import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  removeArticles,
  writeArticle,
} from '@/features/blog/testing/article-files';

import { findBlogMetadata } from './blog';

vi.mock(
  '@repo/blog/path',
  () => import('@/features/blog/testing/article-files'),
);

afterEach(removeArticles);

describe('findBlogMetadata', () => {
  describe('正常系', () => {
    it('MDXファイルが存在する場合はメタデータを返す', async () => {
      await writeArticle('test-slug', {
        title: 'Test Blog',
        description: 'Test Description',
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-02T00:00:00.000Z',
      });

      await expect(findBlogMetadata('test-slug')).resolves.toMatchObject({
        title: 'Test Blog',
        description: 'Test Description',
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-02T00:00:00.000Z',
        cover: { kind: 'image' },
      });
    });
  });

  describe('異常系', () => {
    it('MDXファイルが存在しない場合はnullを返し警告を出す', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const result = await findBlogMetadata('missing-slug');

      expect(result).toBeNull();
      expect(warn).toHaveBeenCalledWith(
        'ブログ "missing-slug" のMDXファイルが存在しないため、記事が無いものとして扱います',
      );
      warn.mockRestore();
    });

    it('frontmatter の壊れた MDX は、無い記事として扱わずに投げる', async () => {
      await writeArticle('broken-slug', { createdAt: '日付でない' });

      await expect(findBlogMetadata('broken-slug')).rejects.toThrow(
        'Invalid frontmatter',
      );
    });
  });
});
