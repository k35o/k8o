import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { getTagSummaries } from '@/features/tags/interface/queries';
import { TagsFrame } from '@/features/tags/ui/tags-frame/tags-frame';
import { TagsIndex } from '@/features/tags/ui/tags-index/tags-index';

export default async function TagsPage(): Promise<ReactNode> {
  const tags = await getTagSummaries();

  return (
    <>
      <PageMeta
        description="k8oで提供するサービスやブログのタグ一覧をまとめたページです。各タグの関連するコンテンツへのリンクを掲載しています。"
        path="/tags"
        title="Tags"
      />
      <TagsFrame>
        <TagsIndex tags={tags} />
      </TagsFrame>
    </>
  );
}
