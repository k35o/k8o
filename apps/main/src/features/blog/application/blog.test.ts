import { findFrontmatter } from '@repo/blog/frontmatter';
import { blogPath } from '@repo/blog/path';
import { describe, expect, it, vi } from 'vitest';

import { findBlogMetadata } from './blog';

vi.mock('@repo/blog/frontmatter');
vi.mock('@repo/blog/path');

describe('findBlogMetadata', () => {
  describe('正常系', () => {
    it('MDXファイルが存在する場合はメタデータを返す', async () => {
      const mockMetadata = {
        title: 'Test Blog',
        description: 'Test Description',
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        featureIds: undefined,
        cover: { kind: 'image' } as const,
      };

      vi.mocked(blogPath).mockReturnValue('/path/to/blog');
      vi.mocked(findFrontmatter).mockResolvedValue(mockMetadata);

      const result = await findBlogMetadata('test-slug');

      expect(result).toBe(mockMetadata);
    });
  });

  describe('異常系', () => {
    it('MDXファイルが存在しない場合はnullを返し警告を出す', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.mocked(blogPath).mockReturnValue('/path/to/blog');
      vi.mocked(findFrontmatter).mockResolvedValue(null);

      const result = await findBlogMetadata('missing-slug');

      expect(result).toBeNull();
      expect(warn).toHaveBeenCalledWith(
        'ブログ "missing-slug" のMDXファイルが存在しないため、記事が無いものとして扱います',
      );
      warn.mockRestore();
    });

    it('ファイル欠損以外のエラーはそのまま投げる', async () => {
      vi.mocked(blogPath).mockReturnValue('/path/to/blog');
      vi.mocked(findFrontmatter).mockRejectedValue(
        new Error('Invalid frontmatter in /path/to/blog'),
      );

      await expect(findBlogMetadata('broken-slug')).rejects.toThrow(
        'Invalid frontmatter',
      );
    });
  });
});
