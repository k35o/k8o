'use client';

import { useAppState } from '@k8ordo/state';
import type { FC } from 'react';

import { BrowserOnly } from '@/components/site/browser-only/browser-only';
import type { Slide } from '@/components/talks/split-slides/split-slides';

import { DeckPresenter } from '../deck-presenter/deck-presenter';
import { DeckPrint } from '../deck-print/deck-print';
import { DeckPlaceholder } from '../deck-viewer/deck-placeholder';
import { DeckViewer } from '../deck-viewer/deck-viewer';
import { slideDeckState } from './deck-state';

type Props = {
  slug: string;
  title: string;
  slides: Slide[];
  qrUrl: string;
  // PDF から作ったデッキ。ページの画像を全面に描き、印刷用の描画と PDF 出力を置かない
  bleed?: boolean;
};

const Deck: FC<Props> = ({ slug, title, slides, qrUrl, bleed = false }) => {
  const [{ mode }] = useAppState(slideDeckState, ['mode']);

  const deck =
    mode === 'presenter' ? (
      <DeckPresenter
        bleed={bleed}
        qrUrl={qrUrl}
        slides={slides}
        slug={slug}
        title={title}
      />
    ) : (
      <DeckViewer
        bleed={bleed}
        qrUrl={qrUrl}
        slides={slides}
        slug={slug}
        title={title}
      />
    );

  return (
    <>
      {deck}
      {/* 印刷/PDF用の全スライド描画（画面では非表示） */}
      {!bleed && <DeckPrint slides={slides} />}
    </>
  );
};

// static mode の HTML は URL の state を既定値で描くので、HTML に描くと発表者のタブで観覧の画面が
// 一度出る。表示する枚も URL の hash で決まりブラウザでしか分からないので、デッキはブラウザでだけ描き、
// HTML にはどちらの画面でもない、題と戻るリンクだけの枠を置く
export const SlideDeck: FC<Props> = (props) => (
  <BrowserOnly fallback={<DeckPlaceholder title={props.title} />}>
    <Deck {...props} />
  </BrowserOnly>
);
