import { field } from '@k8ordo/field';
import type { PageProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';

import { JsonLd } from '@/components/site/json-ld/json-ld';
import { PageMeta } from '@/components/site/page-meta/page-meta';
import { toBlogCard } from '@/features/blog/ui/blog-card/to-blog-card';
import { tagBreadcrumbJsonLd } from '@/features/tags/interface/json-ld';
import { getTagContent } from '@/features/tags/interface/queries';
import { TagContent } from '@/features/tags/ui/tag-content/tag-content';

export const params = field.object({ id: field.integer({ min: 1 }) });

export default async function TagPage({
  params: { id },
}: PageProps<'/tags/:id'>): Promise<ReactNode> {
  const tag = await getTagContent(id);

  return (
    <>
      <PageMeta
        description={`「${tag.name}」タグに関連するブログやトークをまとめたページです。`}
        // タグは 150 ほどあり、1 枚ずつ描くとデプロイの容量が膨らむので、一覧の画像を使う
        image={{ path: '/tags/og.png', alt: 'Tags' }}
        noindex={tag.blogs.length + tag.talks.length === 0}
        path={`/tags/${tag.id.toString()}`}
        title={`タグ: ${tag.name}`}
      />
      <JsonLd data={tagBreadcrumbJsonLd(tag)} />
      <TagContent
        blogs={tag.blogs.map((blog) => toBlogCard(blog))}
        id={tag.id}
        key={tag.id}
        name={tag.name}
        relatedTags={tag.relatedTags}
        talks={tag.talks}
      />
    </>
  );
}
