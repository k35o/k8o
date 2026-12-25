import { describe, expect, it } from 'vitest';

import type { BlogCardItem } from '../blog-card/to-blog-card';
import { groupBlogsByYear } from './group-blogs-by-year';

const createBlog = (id: number, year: number): BlogCardItem => ({
  id,
  slug: `slug-${id}`,
  tags: [],
  title: `タイトル${id}`,
  description: null,
  year,
  publishedOn: `${year}年1月1日`,
  updatedOn: `${year}年1月1日`,
  readingTime: 1,
});

describe('groupBlogsByYear', () => {
  describe('正常系', () => {
    it('複数年を降順でグルーピングするべき', () => {
      const blogs: BlogCardItem[] = [
        createBlog(1, 2025),
        createBlog(2, 2024),
        createBlog(3, 2023),
      ];
      const result = groupBlogsByYear(blogs);
      expect(result.map((g) => g.year)).toStrictEqual([2025, 2024, 2023]);
    });

    it('同一年のグループ内では入力順を保持するべき', () => {
      const blogs: BlogCardItem[] = [
        createBlog(1, 2024),
        createBlog(2, 2024),
        createBlog(3, 2024),
      ];
      const result = groupBlogsByYear(blogs);
      expect(result).toHaveLength(1);
      expect(result[0]?.blogs.map((b) => b.id)).toStrictEqual([1, 2, 3]);
    });
  });

  describe('エッジケース', () => {
    it('空配列のときは空配列を返すべき', () => {
      expect(groupBlogsByYear([])).toStrictEqual([]);
    });

    it('単一年のみのときは 1 グループを返すべき', () => {
      const blogs: BlogCardItem[] = [createBlog(1, 2024), createBlog(2, 2024)];
      const result = groupBlogsByYear(blogs);
      expect(result).toHaveLength(1);
      expect(result[0]?.year).toBe(2024);
    });
  });
});
