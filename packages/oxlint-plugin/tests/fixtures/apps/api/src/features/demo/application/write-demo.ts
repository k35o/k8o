import { db } from '@repo/database';
import { demos } from '@repo/database/schema';

export const saveDemo = async (): Promise<void> => {
  await db.insert(demos).values({});
};
