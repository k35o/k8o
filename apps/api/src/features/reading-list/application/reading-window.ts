import { daysBefore } from '../../../shared/time/days-before.ts';

const READING_WINDOW_DAYS = 90;

// reading-list が並べ、OGP を補い、要約する記事の範囲（直近 90 日）の始まり
export const readingWindowStart = (now: Temporal.Instant): Temporal.Instant =>
  daysBefore(now, READING_WINDOW_DAYS);
