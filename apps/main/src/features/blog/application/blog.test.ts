import { describe, expect, it, vi } from 'vitest';

import { findFrontmatter } from '@/shared/mdx/frontmatter';

import { parseArticle, readArticle } from './article';
import { findBlogMetadata, getBlogToc } from './blog';
import { blogPath } from './path';
import { getTocTree } from './toc-tree';

vi.mock('@/shared/mdx/frontmatter');
vi.mock(import('./article'), async (importOriginal) => ({
  ...(await importOriginal()),
  readArticle: vi.fn(),
}));
vi.mock('./toc-tree');
vi.mock('./path');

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

describe('getBlogToc', () => {
  describe('正常系', () => {
    it('記事の MDX を読み、見出しの木を返す', async () => {
      const toc = {
        depth: 0 as const,
        children: [
          {
            depth: 1 as const,
            text: 'Introduction',
            children: [
              {
                depth: 2 as const,
                text: 'Getting Started',
                children: [],
              },
            ],
          },
        ],
      };
      const article = parseArticle('## Introduction');
      vi.mocked(readArticle).mockResolvedValue(article);
      vi.mocked(getTocTree).mockReturnValue(toc);

      const result = await getBlogToc('test-slug');

      expect(readArticle).toHaveBeenCalledWith('test-slug');
      expect(getTocTree).toHaveBeenCalledWith(article.tree);
      expect(result).toBe(toc);
    });
  });
});
