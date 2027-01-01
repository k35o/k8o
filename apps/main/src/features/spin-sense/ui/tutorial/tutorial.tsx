'use client';

import { Button, Dialog } from '@k8ordo/ui';
import type { Arrow } from '@repo/spin-sense';
import { useEffect, useRef, useState } from 'react';
import type { FC } from 'react';
import { flushSync } from 'react-dom';

import { Board } from '../board/board';
import type { CellView } from '../board/board';
import { JUDGE_DELAY_MS } from '../board/judge-delay';
import {
  TUTORIAL_BOARD,
  TUTORIAL_CELL,
  TUTORIAL_SIGNS,
  TUTORIAL_STEPS,
} from './tutorial-steps';

import styles from './tutorial.module.css';

type Trial = { arrow: Arrow | null; isJudged: boolean };

const NOT_TRIED: Trial = { arrow: null, isJudged: false };

const LAST = TUTORIAL_STEPS.length - 1;

const SOLVED_TEXT = {
  title: '正解！',
  text: 'どの盤面にも、こんなふうに決まるマスが1つだけあります。今度は自分で探してみましょう。',
};

const STILL_UP_TEXT = {
  title: 'もう一度押してみましょう',
  text: '↑のままだと3つ続いてしまいます。もう一度押すと↓になります。',
};

const focusOnMount = (element: HTMLButtonElement | null): void => {
  element?.focus({ preventScroll: true });
};

/** 遊び方。同じ盤面のまま、問題、埋めた形、問題の順に進み、最後に1マス押してもらう */
export const Tutorial: FC<{
  isOpen: boolean;
  onChange: (isOpen: boolean) => void;
}> = ({ isOpen, onChange }) => {
  const [position, setPosition] = useState({ index: 0, previous: 0 });
  const [trial, setTrial] = useState(NOT_TRIED);
  const board = useRef<HTMLDivElement>(null);

  const step = TUTORIAL_STEPS[position.index] ?? TUTORIAL_STEPS[0];
  const before = (TUTORIAL_STEPS[position.previous] ?? step).board;
  const isLast = position.index === LAST;
  const isSolved = trial.isJudged && trial.arrow === 'down';
  const waiting = trial.isJudged ? null : trial.arrow;

  useEffect(() => {
    if (waiting === null) return undefined;
    const timer = setTimeout(() => {
      setTrial({ ...trial, isJudged: true });
    }, JUDGE_DELAY_MS[waiting]);
    return () => {
      clearTimeout(timer);
    };
  }, [waiting, trial]);

  const cells = step.board.map((placed, cell): CellView => {
    const isTarget = cell === TUTORIAL_CELL;
    const isTrying = isLast && isTarget;
    const arrow = isTrying ? trial.arrow : placed;
    const changed = isTrying || before[cell] !== arrow;
    const tone = ((): CellView['tone'] => {
      if (step.broken.some((broken) => broken === cell)) return 'broken';
      if (step.highlighted.some((highlighted) => highlighted === cell)) {
        return 'highlight';
      }
      if (isTrying && isSolved) return 'highlight';
      return TUTORIAL_BOARD[cell] === null ? 'blank' : 'given';
    })();
    return {
      arrow,
      tone,
      isRinged: step.isAimed && isTarget && !isSolved,
      isWaiting: isTrying && waiting !== null,
      turn: changed
        ? arrow === 'down' && (isTrying || before[cell] === 'up')
          ? 'flip'
          : 'appear'
        : undefined,
      isDisabled: !isTrying || isSolved,
    };
  });

  const { title, text } = isSolved
    ? SOLVED_TEXT
    : trial.isJudged
      ? STILL_UP_TEXT
      : step;

  const move = (index: number): void => {
    // 最後は「次へ」が消えるので、押してもらうマスへフォーカスを移す
    flushSync(() => {
      setPosition({ index, previous: position.index });
      setTrial(NOT_TRIED);
    });
    if (index === LAST) {
      board.current
        ?.querySelector<HTMLButtonElement>('button:enabled')
        ?.focus({ preventScroll: true });
    }
  };

  const press = (): void => {
    setTrial({
      arrow: trial.arrow === null ? 'up' : trial.arrow === 'up' ? 'down' : null,
      isJudged: false,
    });
  };

  return (
    <Dialog isOpen={isOpen} onChange={onChange} title="遊び方">
      <div className={styles.root}>
        <div className={styles.board}>
          <Board
            cells={cells}
            initialCell={TUTORIAL_CELL}
            label="説明用の6×6の盤面"
            onPress={press}
            ref={board}
            signs={TUTORIAL_SIGNS}
          />
        </div>
        <div aria-live="polite" className={styles.text}>
          <h3 className={styles.title}>{title}</h3>
          <p className={styles.description}>{text}</p>
        </div>
        <div className={styles.actions}>
          <Button
            aria-disabled={position.index === 0}
            onClick={() => {
              move(position.index - 1);
            }}
            variant="skeleton"
          >
            戻る
          </Button>
          <span className={styles.count}>
            {position.index + 1} / {TUTORIAL_STEPS.length}
          </span>
          <div className={styles.forward}>
            {!isLast && (
              <Button
                onClick={() => {
                  move(position.index + 1);
                }}
              >
                次へ
              </Button>
            )}
            {isSolved && (
              <Button
                key="start"
                onClick={() => {
                  onChange(false);
                }}
                ref={focusOnMount}
              >
                はじめる
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
};
