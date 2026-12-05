/* oxlint-disable import/no-cycle -- Drizzle relations は双方向参照で schema 間の循環を表現するため */

import { relations } from 'drizzle-orm';
import {
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

import { blogComment } from './blog-comment.ts';
import { blogTag } from './blog-tag.ts';
import { blogViews } from './blog-views.ts';
import { talks } from './talks.ts';

export const blogs = sqliteTable(
  'blogs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull(),
    published: integer('published', { mode: 'boolean' }).notNull(),
    // 行を作った日時。記事の日付と一覧の並びは MDX の frontmatter の createdAt で決める
    createdAt: text('created_at')
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (table) => [uniqueIndex('blogs_slug_idx').on(table.slug)],
);

export const blogsRelations = relations(blogs, ({ one, many }) => ({
  views: one(blogViews),
  blogTag: many(blogTag),
  blogComment: many(blogComment),
  talks: many(talks),
}));
