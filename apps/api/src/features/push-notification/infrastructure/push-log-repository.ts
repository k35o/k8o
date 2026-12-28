import { db } from '@repo/database';
import { desc, gte } from '@repo/database/orm';
import type { PushLogKind } from '@repo/database/schema';

type PublicPushLog = {
  id: number;
  kind: PushLogKind;
  title: string;
  body: string;
  url: string | null;
  sentAt: string;
};

// 送信の成否（succeeded・failed）は購読者の数を明かすので返さない
export const findPublicPushLogsSince = (
  since: string,
): Promise<PublicPushLog[]> =>
  db.query.pushLogs.findMany({
    columns: {
      id: true,
      kind: true,
      title: true,
      body: true,
      url: true,
      sentAt: true,
    },
    where: gte(db._schema.pushLogs.sentAt, since),
    orderBy: (logs) => [desc(logs.sentAt)],
  });

// 同期をやり直しても同じ通知が 2 行にならないよう、dedupeKey が重なれば何もしない
export const insertPushLog = async (log: {
  kind: PushLogKind;
  title: string;
  body: string;
  url: string;
  dedupeKey: string;
}): Promise<void> => {
  await db
    .insert(db._schema.pushLogs)
    .values(log)
    .onConflictDoNothing({ target: db._schema.pushLogs.dedupeKey });
};
