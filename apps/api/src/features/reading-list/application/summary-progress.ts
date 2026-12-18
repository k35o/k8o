import { countSummaryProgress } from '../infrastructure/reading-list-repository.ts';
import type { SummaryProgress } from '../infrastructure/reading-list-repository.ts';
import { readingWindowStart } from './reading-window.ts';
import { MAX_SUMMARY_ATTEMPTS } from './summary-policy.ts';

export type { SummaryProgress } from '../infrastructure/reading-list-repository.ts';

export const getSummaryProgress = (): Promise<SummaryProgress> =>
  countSummaryProgress(
    readingWindowStart(Date.now()).toISOString(),
    MAX_SUMMARY_ATTEMPTS,
  );
