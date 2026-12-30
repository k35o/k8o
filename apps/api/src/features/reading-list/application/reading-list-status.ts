import { toTimestamp } from '../../../shared/time/to-timestamp.ts';
import {
  countReadingList,
  countSummaryProgress,
} from '../infrastructure/reading-list-repository.ts';
import type {
  ReadingListTotals,
  SummaryProgress,
} from '../infrastructure/reading-list-repository.ts';
import { readingWindowStart } from './reading-window.ts';
import {
  MAX_SUMMARY_ATTEMPTS,
  MIN_SUMMARY_INPUT_CHARS,
} from './summary-policy.ts';

export type ReadingListStatus = ReadingListTotals & SummaryProgress;

export const getReadingListStatus = async (): Promise<ReadingListStatus> => {
  const [totals, summaryProgress] = await Promise.all([
    countReadingList(),
    countSummaryProgress({
      since: toTimestamp(readingWindowStart(Temporal.Now.instant())),
      minBodyChars: MIN_SUMMARY_INPUT_CHARS,
      maxAttempts: MAX_SUMMARY_ATTEMPTS,
    }),
  ]);
  return { ...totals, ...summaryProgress };
};
