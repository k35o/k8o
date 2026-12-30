import type { RouteContext } from '@k8ordo/framework';
import { BookTextIcon } from '@k8ordo/ui/icons';

import { OgCoverImage } from '@/components/site/og-image/og-cover-image';
import { OgImage } from '@/components/site/og-image/og-image';
import {
  findBlogContent,
  getBlogOgCover,
} from '@/features/blog/interface/queries';

export async function GET({
  params,
}: RouteContext<'/blog/:slug/og.png'>): Promise<Response> {
  const { slug } = params;
  const blog = await findBlogContent(slug);
  if (blog === null) {
    return new Response('Not Found', { status: 404 });
  }
  const cover = await getBlogOgCover(slug);
  if (cover === null) {
    return OgImage({ title: blog.title, icon: BookTextIcon, label: 'Blog' });
  }
  return OgCoverImage({ title: blog.title, cover });
}
