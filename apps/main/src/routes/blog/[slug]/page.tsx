import type { PageProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { getBlogContent } from '@/features/blog/interface/queries';
import { BlogArticle } from '@/features/blog/ui/blog-article/blog-article';
import { BlogLayout } from '@/features/blog/ui/blog-layout/blog-layout';

export default async function BlogPage({
  params,
}: PageProps<'/blog/:slug'>): Promise<ReactNode> {
  const { slug } = params;
  const blog = await getBlogContent(slug);

  return (
    <>
      <PageMeta
        article={{
          publishedTime: blog.createdAt,
          modifiedTime: blog.updatedAt,
        }}
        category={blog.tags.map((tag) => tag.name).join(', ')}
        description={blog.description}
        path={`/blog/${slug}`}
        rssFeedPath="/blog/feed"
        title={blog.title}
        titleTemplate={false}
      />
      <BlogLayout slug={slug}>
        <BlogArticle slug={slug} />
      </BlogLayout>
    </>
  );
}
