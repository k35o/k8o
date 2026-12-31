import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { feedbacks } from './feedback.ts';

export const comments = sqliteTable(
  'comments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    message: text('message'),
    sentAt: text('sent_at'),
    feedbackId: integer('feedback_id').references(() => feedbacks.id),
    createdAt: text('created_at')
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text('updated_at')
      .notNull()
      .$defaultFn(() => new Date().toISOString())
      .$onUpdate(() => new Date().toISOString()),
  },
  (table) => [index('comments_feedback_id_idx').on(table.feedbackId)],
);
