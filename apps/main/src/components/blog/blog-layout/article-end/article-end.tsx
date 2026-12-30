'use client';

import { useState } from 'react';
import type { FC } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';
import { stirWater } from '@/components/site/water/water-loop';

import { Feedback } from '../feedback/feedback';
import { ReadingJellyfish } from './reading-jellyfish';

import styles from './article-end.module.css';

const STIR_WHEN_HAPPY = 0.55;

export const ArticleEnd: FC<{ slug: string }> = ({ slug }) => {
  const [isHelpful, setIsHelpful] = useState(false);

  return (
    <div>
      <ErrorBoundary>
        <ReadingJellyfish isHappy={isHelpful} />
      </ErrorBoundary>
      <section className={styles.feedback}>
        <Feedback
          onHelpful={() => {
            setIsHelpful(true);
            stirWater(STIR_WHEN_HAPPY);
          }}
          slug={slug}
        />
      </section>
    </div>
  );
};
