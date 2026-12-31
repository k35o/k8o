import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { getTalks } from '@/features/talks/interface/queries';
import { TalksIndex } from '@/features/talks/ui/talks-index/talks-index';

export default async function TalksPage(): Promise<ReactNode> {
  const talks = await getTalks();

  return (
    <>
      <PageMeta
        description="過去の登壇テーマや資料へのリンクをまとめています。"
        path="/talks"
        title="Talks"
      />
      <TalksIndex talks={talks} />
    </>
  );
}
