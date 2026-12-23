import { toTimestamp } from '../../../shared/time/to-timestamp.ts';
import { countSummaryProgress } from '../infrastructure/reading-list-repository.ts';
import type { SummaryProgress } from '../infrastructure/reading-list-repository.ts';
import { readingWindowStart } from './reading-window.ts';
import { MAX_SUMMARY_ATTEMPTS } from './summary-policy.ts';

export type { SummaryProgress } from '../infrastructure/reading-list-repository.ts';

export const getSummaryProgress = (): Promise<SummaryProgress> =>
  countSummaryProgress(
    toTimestamp(readingWindowStart(Temporal.Now.instant())),
    MAX_SUMMARY_ATTEMPTS,
  );
