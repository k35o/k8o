'use client';

import { Button } from '@k8ordo/ui';
import { ArrowRightIcon, CircleCheckIcon, CircleXIcon } from '@k8ordo/ui/icons';
import { useRef, useState } from 'react';
import type { CSSProperties, FC } from 'react';

import { VisuallyHidden } from '@/components/site/visually-hidden/visually-hidden';
import { shuffle } from '@/shared/array/shuffle';

import {
  generateDistractors,
  generateRandomHex,
} from '../quiz-colors/quiz-colors';

import styles from './quiz-round.module.css';

export type QuizMode = 'color-to-hex' | 'hex-to-color';

export type QuizScore = { streak: number; correct: number; total: number };

type Question = { targetHex: string; options: readonly string[] };

type OptionState = 'idle' | 'correct' | 'wrong' | 'other';

const OPTION_COUNT = 4;

const createQuestion = (): Question => {
  const targetHex = generateRandomHex();
  return {
    targetHex,
    options: shuffle([
      targetHex,
      ...generateDistractors(targetHex, OPTION_COUNT - 1),
    ]),
  };
};

const PROMPT = {
  'color-to-hex': 'この色のHexコードは？',
  'hex-to-color': 'このHexコードの色は？',
} as const satisfies Record<QuizMode, string>;

const OPTIONS_LABEL = {
  'color-to-hex': 'Hexの選択肢',
  'hex-to-color': '色の選択肢',
} as const satisfies Record<QuizMode, string>;

const OPTION_SUFFIX = {
  idle: '',
  correct: '（正解）',
  wrong: '（あなたの回答・不正解）',
  other: '',
} as const satisfies Record<OptionState, string>;

const paint = (hex: string): CSSProperties => ({
  backgroundColor: `#${hex}`,
  color: `contrast-color(#${hex})`,
});

const optionState = (
  hex: string,
  targetHex: string,
  answeredHex: string | null,
): OptionState => {
  if (answeredHex === null) return 'idle';
  if (hex === targetHex) return 'correct';
  return hex === answeredHex ? 'wrong' : 'other';
};

const focusOnMount = (element: HTMLButtonElement | null): void => {
  element?.focus();
};

export const QuizRound: FC<{
  mode: QuizMode;
  score: QuizScore;
  onAnswer: (isCorrect: boolean) => void;
}> = ({ mode, score, onAnswer }) => {
  const [question, setQuestion] = useState(createQuestion);
  const [answeredHex, setAnsweredHex] = useState<string | null>(null);
  const focusFirstOption = useRef(false);

  const { targetHex, options } = question;
  const answered = answeredHex !== null;
  const isCorrect = answeredHex === targetHex;
  const pickedWrongHex = answered && !isCorrect ? answeredHex : null;
  const comparedHex = mode === 'color-to-hex' ? pickedWrongHex : null;
  const showsTargetColor = mode === 'color-to-hex' || answered;
  const showsTargetHex = mode === 'hex-to-color' || answered;

  const answer = (hex: string): void => {
    setAnsweredHex(hex);
    onAnswer(hex === targetHex);
  };

  const next = (): void => {
    focusFirstOption.current = true;
    setQuestion(createQuestion());
    setAnsweredHex(null);
  };

  return (
    <div className={styles.root}>
      <VisuallyHidden>
        <output>
          {answered
            ? `${isCorrect ? '正解' : '不正解'}。正解は #${targetHex} です`
            : ''}
        </output>
      </VisuallyHidden>
      <div className={styles.stage} data-split={comparedHex !== null}>
        <div
          className={styles.swatch}
          style={showsTargetColor ? paint(targetHex) : undefined}
        >
          {comparedHex !== null && <span className={styles.caption}>正解</span>}
          {showsTargetHex && <span className={styles.hex}>#{targetHex}</span>}
        </div>
        {comparedHex !== null && (
          <div
            className={styles.swatch}
            data-role="picked"
            style={paint(comparedHex)}
          >
            <span className={styles.caption}>あなたの回答</span>
            <span className={styles.hex}>#{comparedHex}</span>
          </div>
        )}
      </div>
      <div className={styles.answer}>
        <p
          className={styles.prompt}
          data-verdict={answered ? (isCorrect ? 'correct' : 'wrong') : 'none'}
        >
          {answered && (isCorrect ? <CircleCheckIcon /> : <CircleXIcon />)}
          {answered ? (isCorrect ? '正解！' : '不正解') : PROMPT[mode]}
        </p>
        <div
          aria-label={OPTIONS_LABEL[mode]}
          className={styles.options}
          data-mode={mode}
          role="group"
        >
          {options.map((hex, index) => {
            const state = optionState(hex, targetHex, answeredHex);

            return (
              <button
                key={hex}
                aria-label={`#${hex}${OPTION_SUFFIX[state]}`}
                className={styles.option}
                data-state={state}
                disabled={answered}
                onClick={() => {
                  answer(hex);
                }}
                ref={
                  index === 0
                    ? (element) => {
                        if (element !== null && focusFirstOption.current) {
                          focusFirstOption.current = false;
                          element.focus();
                        }
                      }
                    : undefined
                }
                style={mode === 'hex-to-color' ? paint(hex) : undefined}
                type="button"
              >
                {mode === 'color-to-hex' && (
                  <span
                    className={styles.chip}
                    style={
                      answered ? { backgroundColor: `#${hex}` } : undefined
                    }
                  />
                )}
                {(mode === 'color-to-hex' || answered) && (
                  <span className={styles.optionHex}>#{hex}</span>
                )}
                {(state === 'correct' || state === 'wrong') && (
                  <span className={styles.mark} data-state={state}>
                    {state === 'correct' ? (
                      <CircleCheckIcon />
                    ) : (
                      <CircleXIcon />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className={styles.footer}>
          <dl className={styles.score}>
            <div className={styles.stat}>
              <dt className={styles.statLabel}>連続正解</dt>
              <dd className={styles.statValue}>{score.streak}</dd>
            </div>
            <div className={styles.stat}>
              <dt className={styles.statLabel}>正答</dt>
              <dd className={styles.statValue}>
                {score.correct} / {score.total}
              </dd>
            </div>
          </dl>
          {answered && (
            <Button
              endIcon={<ArrowRightIcon />}
              onClick={next}
              ref={focusOnMount}
            >
              次の問題へ
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
