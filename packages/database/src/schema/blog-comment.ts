import { index, integer, sqliteTable } from 'drizzle-orm/sqlite-core';

import { blogs } from './blogs.ts';
import { comments } from './comments.ts';

export const blogComment = sqliteTable(
  'blog_comment',
  {
    blogId: integer('blog_id')
      .notNull()
      .references(() => blogs.id),
    commentId: integer('comment_id')
      .notNull()
      .references(() => comments.id),
  },
  (table) => [
    index('blog_comment_blog_id_idx').on(table.blogId),
    index('blog_comment_comment_id_idx').on(table.commentId),
  ],
);
