import type { RouteContext } from '@k8ordo/framework';

import { findBlogDemoScript } from '@/features/blog/interface/queries';

export async function GET({
  params,
}: RouteContext<'/blog/:slug/demos/:demo/script.js'>): Promise<Response> {
  // document.txt と同じく、vite dev は下書きの記事や記事に無い例でも呼ぶ
  const script = await findBlogDemoScript(params.slug, params.demo);
  if (script === null) {
    return new Response('Not Found', { status: 404 });
  }

  return new Response(script, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  });
}
