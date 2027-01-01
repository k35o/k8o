import { easiestReason } from '@repo/spin-sense';
import type { Arrow, Board, Reason, Sign } from '@repo/spin-sense';

/** 履歴に残す1問ぶん。puzzle は serializePuzzle の文字列 */
export type HistoryEntry = {
  puzzle: string;
  /** 間違えたか、ヒントを見たか */
  missed: boolean;
  /** 解くのにかかった秒数。まだ解いていなければ無い */
  seconds: number | undefined;
};

export type HistoryPuzzle = {
  board: Board;
  signs: readonly Sign[];
  reason: Reason;
};

const KEPT = 20;

const PUZZLE = /^(?<cells>[ud.]{36})(?<signs>(?:,\d+-\d+[=x])*)$/u;

const ARROWS = new Map<string, Arrow>([
  ['u', 'up'],
  ['d', 'down'],
]);

export const serializePuzzle = ({
  board,
  signs,
}: {
  board: Board;
  signs: readonly Sign[];
}): string =>
  [
    board.map((arrow) => arrow?.charAt(0) ?? '.').join(''),
    ...signs.map(
      ({ first, second, relation }) =>
        `${first}-${second}${relation === 'same' ? '=' : 'x'}`,
    ),
  ].join(',');

/** 履歴の文字列を問題に戻す。読めないか、どこも決まらない盤面なら null */
export const parsePuzzle = (text: string): HistoryPuzzle | null => {
  const match = PUZZLE.exec(text);
  if (match === null) return null;
  const board = Array.from(
    match.groups?.['cells'] ?? '',
    (letter) => ARROWS.get(letter) ?? null,
  );
  const signs = Array.from(
    text.matchAll(/(\d+)-(\d+)([=x])/gu),
    ([, first, second, mark]): Sign => ({
      first: Number(first),
      second: Number(second),
      relation: mark === '=' ? 'same' : 'opposite',
    }),
  );
  const reason = easiestReason(board, signs);
  return reason === null ? null : { board, signs, reason };
};

/** 開いた問題を先頭にする。前に開いた問題なら、そのときの結果を引き継ぐ */
export const openPuzzle = (
  history: readonly HistoryEntry[],
  puzzle: string,
): HistoryEntry[] => {
  const opened = history.find((entry) => entry.puzzle === puzzle) ?? {
    puzzle,
    missed: false,
    seconds: undefined,
  };
  return [opened, ...history.filter((entry) => entry.puzzle !== puzzle)].slice(
    0,
    KEPT,
  );
};

export const updateEntry = (
  history: readonly HistoryEntry[],
  puzzle: string,
  result: Partial<Omit<HistoryEntry, 'puzzle'>>,
): HistoryEntry[] =>
  history.map((entry) =>
    entry.puzzle === puzzle ? { ...entry, ...result } : entry,
  );
