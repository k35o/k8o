'use client';

import { useAppState } from '@k8ordo/state';
import type { FC } from 'react';

import { BrowserOnly } from '@/components/site/browser-only/browser-only';

import { DeckPresenter } from '../deck-presenter/deck-presenter';
import { DeckPlaceholder } from '../deck-viewer/deck-placeholder';
import { DeckViewer } from '../deck-viewer/deck-viewer';
import { slideDeckState } from './deck-state';
import type { Slide } from './slide';

type Props = {
  slug: string;
  title: string;
  slides: Slide[];
};

const Deck: FC<Props> = (props) => {
  const [{ mode }] = useAppState(slideDeckState, ['mode']);

  return mode === 'presenter' ? (
    <DeckPresenter {...props} />
  ) : (
    <DeckViewer {...props} />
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
