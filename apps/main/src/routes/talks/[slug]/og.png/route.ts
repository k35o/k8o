import type { RouteContext } from '@k8ordo/framework';
import { PresentationIcon } from '@k8ordo/ui/icons';

import { OgImage } from '@/components/site/og-image/og-image';
import { findTalkDeck } from '@/features/talks/interface/queries';

export async function GET({
  params,
}: RouteContext<'/talks/:slug/og.png'>): Promise<Response> {
  const talk = await findTalkDeck(params.slug);
  if (talk === undefined) {
    return new Response('Not Found', { status: 404 });
  }
  return OgImage({
    title: talk.title,
    description: `${talk.eventName}で発表したスライドです。`,
    icon: PresentationIcon,
    label: 'Talks',
  });
}
