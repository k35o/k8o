import type { FC } from 'react';

import { ColorQuiz } from '../color-quiz/color-quiz';

import styles from './color-quiz-index.module.css';

export const ColorQuizIndex: FC = () => (
  <section aria-label="カラーHexクイズ" className={styles.root}>
    <ColorQuiz />
  </section>
);
