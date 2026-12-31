import type { PageProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { getTalkDeck } from '@/features/talks/interface/queries';
import { DeckFrame } from '@/features/talks/ui/deck-frame/deck-frame';
import { PdfDeckArticle } from '@/features/talks/ui/pdf-deck-article/pdf-deck-article';

export default async function TalkDeckPage({
  params,
}: PageProps<'/talks/:slug'>): Promise<ReactNode> {
  const { slug } = params;
  const talk = await getTalkDeck(slug);

  return (
    <>
      <PageMeta
        article={{ publishedTime: talk.eventDate }}
        description={`${talk.eventName}で発表したスライドです。`}
        path={`/talks/${slug}`}
        title={talk.title}
        titleTemplate={false}
      />
      <DeckFrame>
        <PdfDeckArticle key={slug} slug={slug} title={talk.title} />
      </DeckFrame>
    </>
  );
}
