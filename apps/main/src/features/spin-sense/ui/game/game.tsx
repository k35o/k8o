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
import { cn } from '@/shared/class-name/cn';

import { Board } from '../board/board';
import type { CellView } from '../board/board';
import { JUDGE_DELAY_MS } from '../board/judge-delay';
import { Explanation } from '../explanation/explanation';
import { HistoryList } from '../history-list/history-list';
import {
  openPuzzle,
  parsePuzzle,
  serializePuzzle,
  updateEntry,
} from '../history/history';
import type { HistoryEntry } from '../history/history';
import { LevelPicker } from '../level-picker/level-picker';
import { PageHeader } from '../page-header/page-header';
import {
  addAttempt,
  chooseTechnique,
  techniquesOf,
} from '../practice/practice';
import type { Attempt, Practice } from '../practice/practice';
import { practiceState } from '../practice/practice-state';
import { TechniqueFigure } from '../technique-figure/technique-figure';
import { TECHNIQUE_GUIDES } from '../technique-guide/technique-guide';
import { TechniqueList } from '../technique-list/technique-list';
import { TechniqueNote } from '../technique-note/technique-note';
import { Tutorial } from '../tutorial/tutorial';

import styles from './game.module.css';

type Feedback =
  | { kind: 'unsettled'; cell: number }
  | { kind: 'opposite'; cell: number; line: Line };

type Round = {
  puzzle: Pick<OneMovePuzzle, 'board' | 'signs' | 'technique'>;
  startedAt: number;
  /** ダイアログを開いて、時間を止めた時刻 */
  pausedAt: number | null;
  /** 「ヒント」「別の問題」と「次の問題へ」が、同じ場所で入れ替わった時刻 */
  swappedAt: number;
  /** 判定を待っている矢印 */
  pending: { cell: number; arrow: Arrow } | null;
  feedback: Feedback | null;
  /** 1で考え方、2で列、3で答えを見せる */
  hintLevel: 0 | 1 | 2 | 3;
  missed: boolean;
  solved: { reason: Reason; seconds: number } | null;
};

type Message = {
  tone: 'none' | 'correct' | 'wrong';
  title: string;
  detail: string;
};

/** ボタンが入れ替わった直後に届いた、前のボタンへの続けての押しを受け付けない時間 */
const SWAP_GUARD_MS = 300;

const isJustSwapped = ({ swappedAt }: Round): boolean =>
  Date.now() - swappedAt < SWAP_GUARD_MS;

const HINT_LABELS = ['ヒント', 'もっとヒント', '答えを見る', '答えを見る'];

const startRound = (puzzle: Round['puzzle'], missed = false): Round => ({
  puzzle,
  startedAt: Date.now(),
  pausedAt: null,
  swappedAt: 0,
  pending: null,
  feedback: null,
  hintLevel: 0,
  missed,
  solved: null,
});

const newRound = (practice: Practice, attempts: readonly Attempt[]): Round =>
  startRound(
    createOneMovePuzzle(chooseTechnique(attempts, techniquesOf(practice))),
  );

/** ダイアログを読んでいる時間は、解くのにかかった時間に入れない */
const pause = (round: Round): Round => ({
  ...round,
  pending: null,
  pausedAt: Date.now(),
});

const unpause = (round: Round): Round => ({
  ...round,
  startedAt: round.startedAt + (Date.now() - (round.pausedAt ?? Date.now())),
  pausedAt: null,
});

/** 履歴の問題をもう一度開く。解き終えたものと読めないものは null */
const resumeRound = (entry: HistoryEntry | undefined): Round | null => {
  if (entry === undefined || entry.seconds !== undefined) return null;
  const puzzle = parsePuzzle(entry.puzzle);
  if (puzzle === null) return null;
  const { board, signs, reason } = puzzle;
  return startRound(
    { board, signs, technique: reason.technique },
    entry.missed,
  );
};

const messageOf = (round: Round, streak: number): Message => {
  const { solved, feedback } = round;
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
  return {
    tone: 'none',
    title: '決まるマスはどこ？',
    detail:
      round.pending?.arrow === 'down'
        ? 'もう一度押すと、空きに戻ります。'
        : 'マスを押すと↑、もう一度押すと↓が入ります。',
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

export const Game: FC = () => {
  const [
    { hasSeenTutorial, practice, streak, solvedCount, attempts, history },
    update,
  ] = useAppState(practiceState);
  // 読み込み直しても問題が変わらないよう、解いている途中の問題から始める
  const [round, setRound] = useState(() => {
    const first = resumeRound(history[0]) ?? newRound(practice, attempts);
    return hasSeenTutorial ? first : pause(first);
  });
  const [tutorial, setTutorial] = useState(() => ({
    isOpen: !hasSeenTutorial,
    openedAt: Date.now(),
  }));
  const board = useRef<HTMLDivElement>(null);

  const { puzzle, pending, solved, hintLevel } = round;
  const guide = TECHNIQUE_GUIDES[puzzle.technique];
  const hint = hintLevel > 0 ? easiestReason(puzzle.board, puzzle.signs) : null;
  const message = messageOf(round, streak);
  const puzzleText = serializePuzzle(puzzle);

  const openInHistory = useEffectEvent((): void => {
    update((current) => ({
      history: openPuzzle(current.history, puzzleText),
    }));
  });

  // 最初の問題は描画のときに決まり、きっかけになる操作が無いので、ここで残す
  useEffect(() => {
    openInHistory();
  }, [puzzleText]);

  const recordMiss = (): void => {
    update((current) => ({
      streak: 0,
      history: updateEntry(current.history, puzzleText, { missed: true }),
    }));
  };

  const judge = (cell: number, arrow: Arrow): void => {
    const reason = reasonFor(puzzle.board, puzzle.signs, cell);
    if (reason === null) {
      setRound({
        ...round,
        pending: null,
        missed: true,
        feedback: { kind: 'unsettled', cell },
      });
      recordMiss();
      return;
    }
    if (reason.arrow !== arrow) {
      setRound({
        ...round,
        pending: null,
        missed: true,
        feedback: { kind: 'opposite', cell, line: reason.line },
      });
      recordMiss();
      return;
    }
    const now = Date.now();
    const waited = pending === null ? 0 : JUDGE_DELAY_MS[pending.arrow];
    const seconds = Math.max(0, now - waited - round.startedAt) / 1000;
    setRound({
      ...round,
      pending: null,
      feedback: null,
      solved: { reason, seconds },
      swappedAt: now,
    });
    update((current) => ({
      streak: round.missed ? 0 : current.streak + 1,
      solvedCount: current.solvedCount + 1,
      attempts: addAttempt(current.attempts, {
        technique: puzzle.technique,
        seconds,
        missed: round.missed,
      }),
      history: updateEntry(current.history, puzzleText, { seconds }),
    }));
  };

  const judgePending = useEffectEvent((): void => {
    if (pending !== null) judge(pending.cell, pending.arrow);
  });

  useEffect(() => {
    if (pending === null) return undefined;
    const timer = setTimeout(judgePending, JUDGE_DELAY_MS[pending.arrow]);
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
    if (isJustSwapped(round)) return;
    setRound({
      ...newRound(practice, attempts),
      swappedAt: solved === null ? 0 : Date.now(),
    });
    focusBoard();
  };

  const press = (cell: number): void => {
    if (solved !== null || puzzle.board[cell] !== null) return;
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
    if (isJustSwapped(round)) return;
    setRound({
      ...round,
      pending: null,
      feedback: null,
      missed: true,
      hintLevel: hintLevel === 0 ? 1 : hintLevel === 1 ? 2 : 3,
    });
    recordMiss();
  };

  const resume = (entry: HistoryEntry): void => {
    const resumed = resumeRound(entry);
    if (resumed === null) return;
    setRound(resumed);
    focusBoard();
    board.current?.scrollIntoView({ block: 'center' });
  };

  const select = (selected: Practice): void => {
    if (selected === practice) return;
    update({ practice: selected });
    setRound(newRound(selected, attempts));
  };

  const changeTutorial = (isOpen: boolean): void => {
    if (isOpen) {
      setTutorial({ isOpen, openedAt: Date.now() });
      setRound(pause(round));
      return;
    }
    setTutorial({ ...tutorial, isOpen });
    setRound(unpause(round));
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
              <TechniqueNote
                name={TECHNIQUE_GUIDES[solved.reason.technique].name}
              >
                <Explanation
                  board={puzzle.board}
                  reason={solved.reason}
                  signs={puzzle.signs}
                />
              </TechniqueNote>
            )}
            {solved === null && hint !== null && (
              <TechniqueNote name={guide.name}>
                <TechniqueFigure figures={guide.figures} />
                <p>この考え方で解けます。同じところを探してみましょう。</p>
                {hintLevel >= 2 && <p>色のついた列に注目してください。</p>}
                {hintLevel === 3 && (
                  <Explanation
                    board={puzzle.board}
                    reason={hint}
                    signs={puzzle.signs}
                  />
                )}
              </TechniqueNote>
            )}
          </div>
        </section>
        <section
          aria-label="成績と考え方"
          className={cn(styles.card, styles.practice)}
        >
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
            <Heading level="h3">難易度</Heading>
            <LevelPicker onSelect={select} selected={practice} />
          </div>
          <div className={styles.lead}>
            <Heading level="h3">6つの考え方</Heading>
            <p className={styles.detail}>
              どの問題も、このうちのどれかで解けます。間違えた考え方は多めに出題します。選ぶと、その考え方だけを練習できます。
            </p>
          </div>
          <TechniqueList
            attempts={attempts}
            onSelect={select}
            selected={practice}
          />
        </section>
        <section aria-label="履歴" className={styles.card}>
          <div className={styles.lead}>
            <Heading level="h3">履歴</Heading>
            <p className={styles.detail}>
              最近の問題です。解いた問題は答えを見返せます。
            </p>
          </div>
          <HistoryList
            entries={history.filter((entry) => entry.puzzle !== puzzleText)}
            onResume={resume}
            onReview={(isOpen) => {
              setRound(isOpen ? pause(round) : unpause(round));
            }}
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
