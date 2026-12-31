import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { getBlogContents } from '@/features/blog/interface/queries';
import { BlogIndex } from '@/features/blog/ui/blog-index/blog-index';

export default async function BlogIndexPage(): Promise<ReactNode> {
  const blogs = await getBlogContents();

  return (
    <>
      <PageMeta
        description="Webフロントエンドを中心に、日々のことも書いています。"
        path="/blog"
        rssFeedPath="/blog/feed"
        title="Blog"
      />
      <BlogIndex blogs={blogs} />
    </>
  );
}
