import type { FC } from 'react';

import { getPdfDeck, pdfPageSources } from '@/features/talks/interface/queries';
import { PdfPage } from '@/features/talks/ui/pdf-page/pdf-page';
import { SlideDeck } from '@/features/talks/ui/slide-deck/slide-deck/slide-deck';

export const PdfDeckArticle: FC<{ slug: string; title: string }> = async ({
  slug,
  title,
}) => {
  const deck = await getPdfDeck(slug);
  const slides = deck.pages.map((page, index) => ({
    content: (
      <PdfPage
        blocks={page.blocks}
        height={page.height}
        label={`${(index + 1).toString()}枚目`}
        links={page.links}
        {...pdfPageSources(slug, index + 1)}
        width={page.width}
      />
    ),
    notes: page.notes,
  }));
  return <SlideDeck slides={slides} slug={slug} title={title} />;
};
