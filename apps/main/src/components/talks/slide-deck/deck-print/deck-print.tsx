'use client';

import type { FC } from 'react';
import { createPortal } from 'react-dom';

import type { Slide } from '@/components/talks/split-slides/split-slides';

import { Stage } from '../stage/stage';

import styles from './deck-print.module.css';

// 印刷/PDF出力用に全スライドを1枚ずつ body 直下へ描画する。
// 画面では非表示で、@media print のときだけ表示される（deck-print.module.css）。
export const DeckPrint: FC<{ slides: Slide[] }> = ({ slides }) =>
  createPortal(
    <>
      {/* スライドを 16:9 のページとして、画面の配色のまま出力する。@k8ordo/ui は印刷でライトに戻すので、
          color-scheme の規則を画面と同じに書き直す。CSS Modules の CSS はデッキを離れてもタブに残り、ほかの
          ページの印刷も変えるので、デッキと一緒に外れる <style> に書く。href と precedence を付けると head に
          上がって残る。名前付きページは WebKit が照合しない */}
      <style>
        {
          "@media print{@page{size:1280px 720px;margin:0}:root{color-scheme:light dark}[data-color-scheme='light']{color-scheme:light}[data-color-scheme='dark']{color-scheme:dark}}"
        }
      </style>
      <div className={styles.root} data-slide-print="true">
        {slides.map((slide, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- スライドは並び替わらない
          <div className={styles.page} key={index}>
            <Stage flush>{slide.content}</Stage>
          </div>
        ))}
      </div>
    </>,
    document.body,
  );
