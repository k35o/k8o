import type { FC } from 'react';

import { BrowserOnly } from '@/components/browser-only/browser-only';
import { SectionBoundary } from '@/components/error-boundary/error-boundary';

import { Game } from '../game/game';
import { PageHeader } from '../page-header/page-header';

import styles from './spin-sense-index.module.css';

export const SpinSenseIndex: FC = () => (
  <div className={styles.root}>
    <SectionBoundary>
      {/* 出題は Math.random() で決め、成績はブラウザに残すので、ブラウザでだけ描く */}
      <BrowserOnly fallback={<PageHeader />}>
        <Game />
      </BrowserOnly>
    </SectionBoundary>
    <p className={styles.note}>ルールはLinkedInの「Tango」と同じです。</p>
  </div>
);
