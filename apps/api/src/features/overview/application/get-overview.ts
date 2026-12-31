import { getBlogTotals } from '../../blog/interface/queries.ts';
import type { BlogTotals } from '../../blog/interface/queries.ts';
import { getBrowserSupportSyncStatus } from '../../browser-support/interface/queries.ts';
import type { BrowserSupportSyncStatus } from '../../browser-support/interface/queries.ts';
import { getInquiryTotals } from '../../inquiries/interface/queries.ts';
import type { InquiryTotals } from '../../inquiries/interface/queries.ts';
import { getReadingListStatus } from '../../reading-list/interface/queries.ts';
import type { ReadingListStatus } from '../../reading-list/interface/queries.ts';

type SiteOverview = {
  blogs: BlogTotals;
  inquiries: InquiryTotals;
  readingList: ReadingListStatus;
  browserSupport: BrowserSupportSyncStatus;
};

export const getOverview = async (): Promise<SiteOverview> => {
  const [blogs, inquiries, readingList, browserSupport] = await Promise.all([
    getBlogTotals(),
    getInquiryTotals(),
    getReadingListStatus(),
    getBrowserSupportSyncStatus(),
  ]);
  return { blogs, inquiries, readingList, browserSupport };
};
