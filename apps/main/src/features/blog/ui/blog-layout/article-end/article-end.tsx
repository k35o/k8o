'use client';

import { useRef, useState } from 'react';
import type { FC } from 'react';

import { ErrorBoundary } from '@/components/site/error-boundary/error-boundary';

import { Feedback } from '../feedback/feedback';
import { ReadingJellyfish } from './reading-jellyfish';
import { useSway } from './use-sway';

import styles from './article-end.module.css';

export const ArticleEnd: FC<{ slug: string }> = ({ slug }) => {
  const [isHelpful, setIsHelpful] = useState(false);
  const sceneRef = useRef<SVGSVGElement>(null);
  const sway = useSway(sceneRef);

  return (
    <div>
      <ErrorBoundary>
        <ReadingJellyfish isHappy={isHelpful} ref={sceneRef} />
      </ErrorBoundary>
      <section className={styles.feedback}>
        <Feedback
          onHelpful={() => {
            setIsHelpful(true);
            sway();
          }}
          slug={slug}
        />
      </section>
    </div>
  );
};
