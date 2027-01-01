import { Dialog } from '@k8ordo/ui';
import { useState } from 'react';
import type { FC } from 'react';

import { VisuallyHidden } from '@/components/visually-hidden/visually-hidden';

import { ArrowMark } from '../arrow-mark/arrow-mark';
import { Board } from '../board/board';
import type { CellView } from '../board/board';
import { Explanation } from '../explanation/explanation';
import { parsePuzzle } from '../history/history';
import type { HistoryEntry, HistoryPuzzle } from '../history/history';
import { TECHNIQUE_GUIDES } from '../technique-guide/technique-guide';
import { TechniqueNote } from '../technique-note/technique-note';

import styles from './history-list.module.css';

const resultOf = ({ missed, seconds }: HistoryEntry): string => {
  if (seconds === undefined) return '未解答';
  return missed ? '正解' : '一発正解';
};

const solvedCells = ({ board, reason }: HistoryPuzzle): CellView[] =>
  board.map((given, cell) => ({
    arrow: cell === reason.cell ? reason.arrow : given,
    tone: reason.line.cells.includes(cell)
      ? 'highlight'
      : given === null
        ? 'blank'
        : 'given',
    isRinged: cell === reason.cell,
    isDisabled: true,
  }));

/** 前に出した問題の一覧。解いた問題は答えを見返せ、未解答の問題は続きを解ける */
export const HistoryList: FC<{
  /** 新しい順 */
  entries: readonly HistoryEntry[];
  onResume: (entry: HistoryEntry) => void;
  /** 答えを見返すダイアログを開けたり閉じたりしたとき */
  onReview: (isOpen: boolean) => void;
}> = ({ entries, onResume, onReview }) => {
  const [isOpen, setIsOpen] = useState(false);
  // 閉じる動きのあいだも中身を残すため、開いているかどうかとは分けて持つ
  const [shown, setShown] = useState<HistoryPuzzle | null>(null);

  const review = (next: boolean): void => {
    setIsOpen(next);
    onReview(next);
  };

  const items = entries.flatMap((entry) => {
    const puzzle = parsePuzzle(entry.puzzle);
    return puzzle === null ? [] : [{ entry, puzzle }];
  });

  if (items.length === 0) {
    return <p className={styles.empty}>出題した問題が、ここに並びます。</p>;
  }

  return (
    <>
      <ul className={styles.root}>
        {items.map(({ entry, puzzle }, index) => (
          <li key={entry.puzzle}>
            <button
              className={styles.item}
              onClick={() => {
                if (entry.seconds === undefined) {
                  onResume(entry);
                  return;
                }
                setShown(puzzle);
                review(true);
              }}
              type="button"
            >
              <VisuallyHidden>{index + 1}つ前の問題</VisuallyHidden>
              <span aria-hidden="true" className={styles.board}>
                {puzzle.board.map((arrow, cell) => (
                  <span
                    // oxlint-disable-next-line react/no-array-index-key -- マスは並び替わらない
                    key={cell}
                    className={styles.cell}
                  >
                    {arrow !== null && <ArrowMark arrow={arrow} />}
                  </span>
                ))}
              </span>
              <span
                className={styles.result}
                data-clean={entry.seconds !== undefined && !entry.missed}
              >
                {resultOf(entry)}
              </span>
              <span className={styles.seconds}>
                {entry.seconds === undefined
                  ? '続きを解く'
                  : `${entry.seconds.toFixed(1)}秒`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog isOpen={isOpen} onChange={review} title="前に解いた問題">
        {shown !== null && (
          <div className={styles.detail}>
            <div className={styles.detailBoard}>
              <Board
                cells={solvedCells(shown)}
                label="前に解いた6×6の盤面"
                signs={shown.signs}
              />
            </div>
            <TechniqueNote name={TECHNIQUE_GUIDES[shown.reason.technique].name}>
              <Explanation
                board={shown.board}
                reason={shown.reason}
                signs={shown.signs}
              />
            </TechniqueNote>
          </div>
        )}
      </Dialog>
    </>
  );
};
