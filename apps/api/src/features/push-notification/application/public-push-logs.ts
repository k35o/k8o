import { daysBefore } from '../../../shared/time/days-before.ts';
import { toTimestamp } from '../../../shared/time/to-timestamp.ts';
import { findPublicPushLogsSince } from '../infrastructure/push-log-repository.ts';

// 通知は 1 日に 1〜2 件届くので、公開の履歴は直近 2 週間に絞る
const PUSH_LOG_HISTORY_DAYS = 14;

export const getPublicPushLogs = async (): Promise<{
  logs: Awaited<ReturnType<typeof findPublicPushLogsSince>>;
}> => ({
  logs: await findPublicPushLogsSince(
    toTimestamp(daysBefore(Temporal.Now.instant(), PUSH_LOG_HISTORY_DAYS)),
  ),
});
