'use client';

import { Button, Toolbar } from '@k8ordo/ui';
import { useState } from 'react';
import type { FC } from 'react';

import { BrowserOnly } from '@/components/site/browser-only/browser-only';

import { QuizRound } from './quiz-round';
import type { QuizMode, QuizScore } from './quiz-round';

import styles from './color-quiz.module.css';

const MODES = [
  { id: 'color-to-hex', label: '色からHex' },
  { id: 'hex-to-color', label: 'Hexから色' },
] as const satisfies ReadonlyArray<{ id: QuizMode; label: string }>;

export const ColorQuiz: FC = () => {
  const [mode, setMode] = useState<QuizMode>('color-to-hex');
  const [score, setScore] = useState<QuizScore>({
    streak: 0,
    correct: 0,
    total: 0,
  });

  const handleAnswer = (isCorrect: boolean): void => {
    setScore((prev) => ({
      streak: isCorrect ? prev.streak + 1 : 0,
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    }));
  };

  return (
    <div className={styles.root}>
      <div className={styles.modes}>
        <Toolbar.Root aria-label="出題の形式">
          {MODES.map(({ id, label }) => (
            <Toolbar.Item
              key={id}
              renderItem={(props) => (
                <Button
                  {...props}
                  aria-pressed={mode === id}
                  onClick={() => {
                    setMode(id);
                  }}
                  size="sm"
                  variant="skeleton"
                >
                  {label}
                </Button>
              )}
            />
          ))}
        </Toolbar.Root>
      </div>
      {/* 出題は Math.random() で決めるので、HTML と食い違わないようブラウザでだけ描く */}
      <BrowserOnly>
        <QuizRound
          key={mode}
          mode={mode}
          onAnswer={handleAnswer}
          score={score}
        />
      </BrowserOnly>
    </div>
  );
};
