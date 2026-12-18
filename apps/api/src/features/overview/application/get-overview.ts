import { getBrowserSupportSyncStatus } from '../../browser-support/interface/queries.ts';
import type { BrowserSupportSyncStatus } from '../../browser-support/interface/queries.ts';
import { getSummaryProgress } from '../../reading-list/interface/queries.ts';
import type { SummaryProgress } from '../../reading-list/interface/queries.ts';
import { findOverview } from '../infrastructure/overview-repository.ts';
import type { Overview } from '../infrastructure/overview-repository.ts';

type SiteOverview = Overview & {
  readingList: SummaryProgress;
  browserSupport: BrowserSupportSyncStatus;
};

export const getOverview = async (): Promise<SiteOverview> => {
  const [overview, summaryProgress, browserSupport] = await Promise.all([
    findOverview(),
    getSummaryProgress(),
    getBrowserSupportSyncStatus(),
  ]);
  return {
    ...overview,
    readingList: { ...overview.readingList, ...summaryProgress },
    browserSupport,
  };
};
