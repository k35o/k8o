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
import { MAX_SUMMARY_ATTEMPTS } from './summary-policy.ts';

export type ReadingListStatus = ReadingListTotals & SummaryProgress;

export const getReadingListStatus = async (): Promise<ReadingListStatus> => {
  const [totals, summaryProgress] = await Promise.all([
    countReadingList(),
    countSummaryProgress(
      toTimestamp(readingWindowStart(Temporal.Now.instant())),
      MAX_SUMMARY_ATTEMPTS,
    ),
  ]);
  return { ...totals, ...summaryProgress };
};
