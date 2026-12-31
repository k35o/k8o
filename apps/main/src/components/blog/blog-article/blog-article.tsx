import { notFound } from '@k8ordo/framework';
import { articleLoaders } from '@repo/blog/article-loaders';
import type { FC } from 'react';

import { blogMdxComponents } from '@/components/blog/blog-mdx-components/blog-mdx-components';
import { MdxContent } from '@/components/site/mdx-base/mdx-base';

export const BlogArticle: FC<{ slug: string }> = async ({ slug }) => {
  const load = articleLoaders.get(slug);
  if (load === undefined) {
    notFound();
  }
  const Article = await load();
  const content = (
    <MdxContent Content={Article} components={blogMdxComponents(slug)} />
  );
  // レビュワーは dev の口とだけ話すので、ビルドの client の束に入れないよう dev でだけ読み込む
  if (import.meta.env.DEV) {
    const { BlogReview } =
      await import('@/components/blog/blog-review/blog-review');
    return (
      <BlogReview key={slug} slug={slug}>
        {content}
      </BlogReview>
    );
  }
  return content;
};
