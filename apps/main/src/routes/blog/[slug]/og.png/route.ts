import type { RouteContext } from '@k8ordo/framework';

import { OgCoverImage } from '@/components/site/og-image/og-cover-image';
import { findBlogOg } from '@/features/blog/interface/queries';

export async function GET({
  params: { slug },
}: RouteContext<'/blog/:slug/og.png'>): Promise<Response> {
  const og = await findBlogOg(slug);
  return og === null
    ? new Response('Not Found', { status: 404 })
    : OgCoverImage(og);
}
