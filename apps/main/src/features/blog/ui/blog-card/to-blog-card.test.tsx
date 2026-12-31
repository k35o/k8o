import { describe, expect, it } from 'vitest';

import type { BlogSummary } from '@/features/blog/interface/queries';

import { BlogCover } from '../blog-cover/blog-cover';
import { toBlogCard } from './to-blog-card';

const blog: BlogSummary = {
  id: 1,
  slug: 'slug',
  tags: ['CSS'],
  title: 'タイトル',
  description: null,
  createdAt: '2024-03-01T00:00:00.000Z',
  updatedAt: '2024-11-20T00:00:00.000Z',
  cover: { kind: 'image' },
};

describe('toBlogCard', () => {
  describe('正常系', () => {
    it('公開日を、画面に出す文字列にするべき', () => {
      expect(toBlogCard(blog)).toStrictEqual({
        id: 1,
        slug: 'slug',
        tags: ['CSS'],
        title: 'タイトル',
        description: null,
        cover: <BlogCover cover={{ kind: 'image' }} slug="slug" />,
        year: 2024,
        publishedOn: '2024年3月1日',
      });
    });
  });

  describe('エッジケース', () => {
    it('年境界をまたぐ記事を、日本時間の年と日付にするべき', () => {
      const newYear = toBlogCard({
        ...blog,
        createdAt: '2024-12-31T15:00:00.000Z',
      });
      const newYearsEve = toBlogCard({
        ...blog,
        createdAt: '2024-12-31T14:59:59.999Z',
      });

      expect([newYear.year, newYear.publishedOn]).toStrictEqual([
        2025,
        '2025年1月1日',
      ]);
      expect([newYearsEve.year, newYearsEve.publishedOn]).toStrictEqual([
        2024,
        '2024年12月31日',
      ]);
    });
  });
});
