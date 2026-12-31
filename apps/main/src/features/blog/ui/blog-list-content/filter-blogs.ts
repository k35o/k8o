import { matchesSearchQuery } from '@/shared/search/search-filter';

import type { BlogCardItem } from '../blog-card/to-blog-card';

export const filterBlogs = (
  blogs: readonly BlogCardItem[],
  query: string,
): BlogCardItem[] =>
  blogs.filter((blog) =>
    matchesSearchQuery(query, [
      blog.title,
      blog.description ?? '',
      ...blog.tags,
    ]),
  );
