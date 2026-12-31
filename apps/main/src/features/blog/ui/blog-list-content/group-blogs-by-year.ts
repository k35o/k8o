import type { BlogCardItem } from '../blog-card/to-blog-card';

export type BlogYearGroup = {
  year: number;
  blogs: BlogCardItem[];
};

export const groupBlogsByYear = (
  blogs: readonly BlogCardItem[],
): BlogYearGroup[] =>
  [...Map.groupBy(blogs, ({ year }) => year)]
    .toSorted(([a], [b]) => b - a)
    .map(([year, items]) => ({ year, blogs: items }));
