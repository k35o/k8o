import { dateInJapan } from '@repo/date';

import type { BlogSummary } from '@/features/blog/interface/queries';

export type BlogYearGroup = {
  year: number;
  blogs: BlogSummary[];
};

export const groupBlogsByYear = (
  blogs: readonly BlogSummary[],
): BlogYearGroup[] => {
  const groups = new Map<number, BlogSummary[]>();
  for (const blog of blogs) {
    const { year } = dateInJapan(blog.createdAt);
    const existing = groups.get(year);
    if (existing === undefined) {
      groups.set(year, [blog]);
    } else {
      existing.push(blog);
    }
  }

  return [...groups.entries()]
    .toSorted(([a], [b]) => b - a)
    .map(([year, items]) => ({ year, blogs: items }));
};
