'use client';

import { useAppState } from '@k8ordo/state';
import { Button, Heading } from '@k8ordo/ui';
import { ArrowRightIcon } from '@k8ordo/ui/icons';
import {
  createOneMovePuzzle,
  easiestReason,
  reasonFor,
} from '@repo/spin-sense';
import type { Arrow, Line, OneMovePuzzle, Reason } from '@repo/spin-sense';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { FC } from 'react';

import { VisuallyHidden } from '@/components/visually-hidden/visually-hidden';

import { Board } from '../board/board';
import type { CellView } from '../board/board';
import { JUDGE_DELAY_MS } from '../board/judge-delay';
import { Explanation } from '../explanation/explanation';
import { PageHeader } from '../page-header/page-header';
import { addAttempt, chooseTechnique } from '../practice/practice';
import type { Attempt } from '../practice/practice';
import { practiceState } from '../practice/practice-state';
import { TechniqueFigure } from '../technique-figure/technique-figure';
import { TECHNIQUE_GUIDES } from '../technique-guide/technique-guide';
import { TechniqueList } from '../technique-list/technique-list';
import type { Practice } from '../technique-list/technique-list';
import { TechniqueNote } from '../technique-note/technique-note';
import { Tutorial } from '../tutorial/tutorial';

import styles from './game.module.css';

type Feedback =
  | { kind: 'unsettled'; cell: number }
  | { kind: 'opposite'; cell: number; line: Line };

type Round = {
  puzzle: OneMovePuzzle;
  startedAt: number;
  /** 判定を待っている矢印 */
  pending: { cell: number; arrow: Arrow } | null;
  feedback: Feedback | null;
  /** 1で考え方、2で列、3で答えを見せる */
  hintLevel: 0 | 1 | 2 | 3;
  missed: boolean;
  solved: { reason: Reason; seconds: number; at: number } | null;
};

type Message = {
  tone: 'none' | 'correct' | 'wrong';
  title: string;
  detail: string;
};

/** 正解した勢いで続けて押しても、次の問題へ進まない時間 */
const NEXT_GUARD_MS = 500;

const HINT_LABELS = ['ヒント', 'もっとヒント', '答えを見る', '答えを見る'];

const startRound = (
  practice: Practice,
  attempts: readonly Attempt[],
): Round => ({
  puzzle: createOneMovePuzzle(
    practice === 'auto' ? chooseTechnique(attempts) : practice,
  ),
  startedAt: Date.now(),
  pending: null,
  feedback: null,
  hintLevel: 0,
  missed: false,
  solved: null,
});

const messageOf = (round: Round, streak: number, isNew: boolean): Message => {
  const { puzzle, solved, feedback, hintLevel } = round;
  if (solved !== null) {
    return {
      tone: 'correct',
      title: '正解！',
      detail: `${solved.seconds.toFixed(1)}秒${streak > 1 ? `（${streak}問連続）` : ''}`,
    };
  }
  if (feedback?.kind === 'unsettled') {
    return {
      tone: 'wrong',
      title: 'ここはまだ決まりません',
      detail: '↑と↓、どちらも入る可能性があります。',
    };
  }
  if (feedback?.kind === 'opposite') {
    return {
      tone: 'wrong',
      title: 'おしい！向きが逆です',
      detail: '場所は合っています。色のついた列を見てみましょう。',
    };
  }
  if (isNew && hintLevel === 0) {
    return {
      tone: 'none',
      title: `新しい考え方：${TECHNIQUE_GUIDES[puzzle.technique].name}`,
      detail: '下の図と同じところを探してみましょう。',
    };
  }
  return {
    tone: 'none',
    title: '決まるマスはどこ？',
    detail: 'マスを押すと↑、もう一度押すと↓が入ります。',
  };
};

/** 色をつける列。ヒントでは2回目から見せる */
const highlightedLine = (round: Round, hint: Reason | null): Line | null => {
  if (round.solved !== null) return round.solved.reason.line;
  if (round.feedback?.kind === 'opposite') return round.feedback.line;
  return round.hintLevel >= 2 ? (hint?.line ?? null) : null;
};

const cellViews = (round: Round, hint: Reason | null): CellView[] => {
  const { puzzle, pending, feedback, solved, hintLevel } = round;
  const line = highlightedLine(round, hint);
  return puzzle.board.map((given, cell): CellView => {
    if (pending?.cell === cell) {
      return {
        arrow: pending.arrow,
        tone: 'blank',
        isRinged: true,
        isWaiting: true,
        turn: pending.arrow === 'up' ? 'appear' : 'flip',
      };
    }
    const isAnswer = solved?.reason.cell === cell;
    const tone = ((): CellView['tone'] => {
      if (feedback?.cell === cell) return 'broken';
      if (line?.cells.includes(cell) === true) return 'highlight';
      return given === null ? 'blank' : 'given';
    })();
    return {
      arrow: isAnswer ? solved.reason.arrow : given,
      tone,
      isRinged: isAnswer || (hintLevel === 3 && hint?.cell === cell),
    };
  });
};

const focusOnMount = (element: HTMLButtonElement | null): void => {
  element?.focus({ preventScroll: true });
};

const GUIDE_HINTS = {
  0: null,
  1: 'この考え方で解けます。同じところを探してみましょう。',
  2: '色のついた列に注目してください。',
  3: null,
} as const satisfies Record<Round['hintLevel'], string | null>;

export const Game: FC = () => {
  const [{ hasSeenTutorial, streak, solvedCount, attempts }, update] =
    useAppState(practiceState);
  const [practice, setPractice] = useState<Practice>('auto');
  const [round, setRound] = useState(() => startRound('auto', attempts));
  const [tutorial, setTutorial] = useState(() => ({
    isOpen: !hasSeenTutorial,
    openedAt: Date.now(),
  }));
  const board = useRef<HTMLDivElement>(null);

  const { puzzle, pending, solved, hintLevel } = round;
  const guide = TECHNIQUE_GUIDES[puzzle.technique];
  const hint = hintLevel > 0 ? easiestReason(puzzle.board, puzzle.signs) : null;
  const isNew = attempts.every(
    ({ technique }) => technique !== puzzle.technique,
  );
  const message = messageOf(round, streak, isNew);
  const showsGuide = hintLevel === 1 || hintLevel === 2 || isNew;

  const judge = (cell: number, arrow: Arrow): void => {
    const reason = reasonFor(puzzle.board, puzzle.signs, cell);
    if (reason === null) {
      setRound({
        ...round,
        pending: null,
        missed: true,
        feedback: { kind: 'unsettled', cell },
      });
      update({ streak: 0 });
      return;
    }
    if (reason.arrow !== arrow) {
      setRound({
        ...round,
        pending: null,
        missed: true,
        feedback: { kind: 'opposite', cell, line: reason.line },
      });
      update({ streak: 0 });
      return;
    }
    const at = Date.now();
    const waited = pending === null ? 0 : JUDGE_DELAY_MS;
    const seconds = Math.max(0, at - waited - round.startedAt) / 1000;
    setRound({
      ...round,
      pending: null,
      feedback: null,
      solved: { reason, seconds, at },
    });
    update((current) => ({
      streak: round.missed ? 0 : current.streak + 1,
      solvedCount: current.solvedCount + 1,
      attempts: addAttempt(current.attempts, {
        technique: puzzle.technique,
        seconds,
        missed: round.missed,
      }),
    }));
  };

  const judgePending = useEffectEvent((): void => {
    if (pending !== null) judge(pending.cell, pending.arrow);
  });

  useEffect(() => {
    if (pending === null) return undefined;
    const timer = setTimeout(judgePending, JUDGE_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [pending]);

  const focusBoard = (): void => {
    board.current
      ?.querySelector<HTMLButtonElement>('button[tabindex="0"]')
      ?.focus({ preventScroll: true });
  };

  const next = (): void => {
    setRound(startRound(practice, attempts));
    focusBoard();
  };

  const press = (cell: number): void => {
    if (solved !== null) {
      if (Date.now() - solved.at > NEXT_GUARD_MS) next();
      return;
    }
    if (puzzle.board[cell] !== null) return;
    const current = pending?.cell === cell ? pending.arrow : null;
    setRound({
      ...round,
      feedback: null,
      pending:
        current === 'down'
          ? null
          : { cell, arrow: current === 'up' ? 'down' : 'up' },
    });
  };

  const choose = (cell: number, arrow: Arrow): void => {
    if (solved !== null || puzzle.board[cell] !== null) return;
    judge(cell, arrow);
  };

  const showHint = (): void => {
    setRound({
      ...round,
      pending: null,
      feedback: null,
      missed: true,
      hintLevel: hintLevel === 0 ? 1 : hintLevel === 1 ? 2 : 3,
    });
    update({ streak: 0 });
  };

  const select = (selected: Practice): void => {
    setPractice(selected);
    setRound(startRound(selected, attempts));
  };

  const changeTutorial = (isOpen: boolean): void => {
    const now = Date.now();
    if (isOpen) {
      setTutorial({ isOpen, openedAt: now });
      setRound({ ...round, pending: null });
      return;
    }
    // 遊び方を読んでいた時間は、解くのにかかった時間に入れない
    setTutorial({ ...tutorial, isOpen });
    setRound({
      ...round,
      startedAt: round.startedAt + (now - tutorial.openedAt),
    });
    update({ hasSeenTutorial: true });
  };

  return (
    <>
      <PageHeader
        action={
          <Button
            color="base"
            onClick={() => {
              changeTutorial(true);
            }}
            size="sm"
            variant="outline"
          >
            遊び方
          </Button>
        }
      />
      <div className={styles.root}>
        <section aria-label="盤面" className={styles.card}>
          <div
            className={styles.message}
            data-tone={message.tone}
            role="status"
          >
            <p className={styles.title}>{message.title}</p>
            <p className={styles.detail}>{message.detail}</p>
          </div>
          <Board
            cells={cellViews(round, hint)}
            label="6×6の盤面。矢印キーで移動し、1で↑、2で↓を入れます"
            onChoose={choose}
            onPress={press}
            ref={board}
            signs={puzzle.signs}
          />
          <VisuallyHidden>
            <output>
              {pending !== null &&
                (pending.arrow === 'up' ? '上向き' : '下向き')}
            </output>
          </VisuallyHidden>
          {solved === null ? (
            <div className={styles.tools}>
              <Button
                aria-disabled={hintLevel === 3}
                onClick={showHint}
                variant="skeleton"
              >
                {HINT_LABELS[hintLevel]}
              </Button>
              <Button onClick={next} variant="skeleton">
                別の問題
              </Button>
            </div>
          ) : (
            <Button
              endIcon={<ArrowRightIcon />}
              onClick={next}
              ref={focusOnMount}
              size="lg"
              width="full"
            >
              次の問題へ
            </Button>
          )}
          <div aria-live="polite">
            {solved !== null && (
              <Explanation
                board={puzzle.board}
                reason={solved.reason}
                signs={puzzle.signs}
              />
            )}
            {solved === null && hintLevel === 3 && hint !== null && (
              <Explanation
                board={puzzle.board}
                reason={hint}
                signs={puzzle.signs}
              />
            )}
            {solved === null && hintLevel < 3 && showsGuide && (
              <TechniqueNote name={guide.name}>
                <TechniqueFigure figures={guide.figures} />
                <p>{GUIDE_HINTS[hintLevel] ?? guide.text}</p>
              </TechniqueNote>
            )}
          </div>
        </section>
        <section aria-label="成績と考え方" className={styles.card}>
          <dl className={styles.score}>
            <div>
              <dt className={styles.scoreLabel}>連続正解</dt>
              <dd className={styles.scoreValue}>{streak}</dd>
            </div>
            <div>
              <dt className={styles.scoreLabel}>解いた問題</dt>
              <dd className={styles.scoreValue}>{solvedCount}</dd>
            </div>
          </dl>
          <div className={styles.lead}>
            <Heading level="h3">6つの考え方</Heading>
            <p className={styles.detail}>
              どの問題も、このうちのどれかで解けます。選ぶと、その考え方だけを練習できます。
            </p>
          </div>
          <TechniqueList
            attempts={attempts}
            onSelect={select}
            selected={practice}
          />
        </section>
      </div>
      <Tutorial
        key={tutorial.openedAt}
        isOpen={tutorial.isOpen}
        onChange={changeTutorial}
      />
    </>
  );
};
