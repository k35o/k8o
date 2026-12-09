import type { PageProps } from '@k8ordo/framework';
import type { ReactNode } from 'react';

import { PageMeta } from '@/components/site/page-meta/page-meta';
import { DeckFrame } from '@/components/talks/deck-frame/deck-frame';
import { PdfDeckArticle } from '@/components/talks/pdf-deck-article/pdf-deck-article';
import { SlideArticle } from '@/components/talks/slide-article/slide-article';
import { getTalkDeck } from '@/features/talks/interface/queries';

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
        {talk.deck.kind === 'pdf' ? (
          <PdfDeckArticle key={slug} slug={slug} title={talk.title} />
        ) : (
          <SlideArticle key={slug} slug={slug} />
        )}
      </DeckFrame>
    </>
  );
}
