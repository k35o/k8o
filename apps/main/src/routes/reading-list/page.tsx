import type { ReactNode } from 'react';

import { ReadingListIndex } from '@/components/reading-list/reading-list-index/reading-list-index';
import { PageMeta } from '@/components/site/page-meta/page-meta';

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
