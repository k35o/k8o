import type { RouteContext } from '@k8ordo/framework';
import { BookTextIcon } from '@k8ordo/ui/icons';

import { OgCodeImage } from '@/components/site/og-image/og-code-image';
import { OgImage } from '@/components/site/og-image/og-image';
import {
  findBlogContent,
  getBlogOgCode,
} from '@/features/blog/interface/queries';

export async function GET({
  params,
}: RouteContext<'/blog/:slug/og.png'>): Promise<Response> {
  const { slug } = params;
  const blog = await findBlogContent(slug);
  if (blog === null) {
    return new Response('Not Found', { status: 404 });
  }
  const code = await getBlogOgCode(slug);
  if (code === null) {
    return OgImage({ title: blog.title, icon: BookTextIcon, label: 'Blog' });
  }
  return OgCodeImage({
    title: blog.title,
    code,
    icon: BookTextIcon,
    label: 'Blog',
  });
}
