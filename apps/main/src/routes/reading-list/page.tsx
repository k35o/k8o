import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { ReadingListIndex } from '@/features/reading-list/ui/reading-list-index/reading-list-index';

export default function ReadingListPage(): ReactNode {
  return (
    <>
      <PageMeta
        description="AIとWebフロントエンドまわりの記事を集めています。"
        path="/reading-list"
        rssFeedPath="/reading-list/feed"
        title="Readings"
      />
      <ReadingListIndex />
    </>
  );
}
