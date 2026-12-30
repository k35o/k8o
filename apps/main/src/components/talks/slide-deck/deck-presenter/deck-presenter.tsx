'use client';

import { useAppState } from '@k8ordo/state';
import type { FC } from 'react';

import type { Slide } from '@/components/talks/split-slides/split-slides';
import { cn } from '@/shared/class-name/cn';

import { useDeckController } from '../hooks/use-deck-controller';
import { useClosePresenterOnViewerStop } from '../hooks/use-presenter-lifecycle';
import { NavButton } from '../nav-button/nav-button';
import { coverSite } from '../slide-deck/cover-site';
import { slideDeckState } from '../slide-deck/deck-state';
import { SlideStatus } from '../slide-status/slide-status';
import { Stage } from '../stage/stage';

import styles from './deck-presenter.module.css';

export const DeckPresenter: FC<{
  slug: string;
  title: string;
  slides: Slide[];
  qrUrl: string;
  bleed: boolean;
}> = ({ slug, title, slides, qrUrl, bleed }) => {
  const total = slides.length;
  const { index, next, prev } = useDeckController({
    total,
    channelName: `slides:${slug}`,
  });
  const current = slides[index] ?? slides[0];
  const nextSlide = slides[index + 1];
  const [{ session: sessionId }] = useAppState(slideDeckState, ['session']);
  useClosePresenterOnViewerStop({ slug, sessionId });

  return (
    <section
      aria-label={`${title} - 発表者モード`}
      className={styles.root}
      ref={coverSite}
    >
      <SlideStatus index={index} total={total} />
      <header className={styles.header}>
        <p className={styles.title}>
          {title} <span className={styles.mode}>- 発表者モード</span>
        </p>
        <p className={styles.counter}>
          {index + 1} <span className={styles.total}>/ {total}</span>
        </p>
      </header>
      <div className={styles.panels}>
        <section aria-label="現在のスライド" className={styles.current}>
          <div className={styles.slot}>
            <Stage
              bleed={bleed}
              key={`current-${index.toString()}`}
              qrUrl={qrUrl}
            >
              {current?.content}
            </Stage>
          </div>
        </section>
        <section aria-label="次のスライド" className={styles.next}>
          <p className={styles.caption}>次のスライド</p>
          <div className={cn(styles.slot, styles.nextSlot)}>
            {nextSlide === undefined ? (
              <div className={styles.end}>これが最後のスライドです</div>
            ) : (
              <Stage bleed={bleed} key={`next-${index.toString()}`}>
                {nextSlide.content}
              </Stage>
            )}
          </div>
        </section>
        <section aria-label="発表者ノート" className={styles.notes}>
          <p className={styles.caption}>ノート</p>
          <div className={styles.notesBody}>
            {current === undefined || current.notes.length === 0 ? (
              <p className={styles.empty}>ノートはありません</p>
            ) : (
              current.notes.map((note, i) => (
                // oxlint-disable-next-line react/no-array-index-key -- ノートは並び替わらない
                <div key={i.toString()}>{note}</div>
              ))
            )}
          </div>
        </section>
      </div>
      <footer className={styles.footer}>
        <NavButton direction="prev" disabled={index === 0} onAction={prev} />
        <NavButton
          direction="next"
          disabled={index === total - 1}
          onAction={next}
        />
      </footer>
    </section>
  );
};
