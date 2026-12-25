import type { BlogCardItem } from '../blog-card/to-blog-card';

export type BlogYearGroup = {
  year: number;
  blogs: BlogCardItem[];
};

export const groupBlogsByYear = (
  blogs: readonly BlogCardItem[],
): BlogYearGroup[] => {
  const groups = new Map<number, BlogCardItem[]>();
  for (const blog of blogs) {
    const existing = groups.get(blog.year);
    if (existing === undefined) {
      groups.set(blog.year, [blog]);
    } else {
      existing.push(blog);
    }
  }

  return [...groups.entries()]
    .toSorted(([a], [b]) => b - a)
    .map(([year, items]) => ({ year, blogs: items }));
};
