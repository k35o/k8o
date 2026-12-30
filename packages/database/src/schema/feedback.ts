import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const feedbacks = sqliteTable('feedbacks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
});
