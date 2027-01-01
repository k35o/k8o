import {
  countOf,
  HALF,
  LINES,
  PATTERNS,
  POSITIONS,
  relationOf,
  runsIn,
  SIZE,
} from './board.ts';
import type { Arrow, Board, Sign } from './board.ts';
import { easiestReasons, settledCells } from './techniques.ts';
import type { Technique } from './techniques.ts';

/** 0 以上 1 未満の数を返す。Math.random と同じ */
type Random = () => number;

type Puzzle = {
  board: Board;
  signs: readonly Sign[];
  solution: readonly Arrow[];
};

/** 次に決まるマスが、盤全体で1つだけの問題 */
export type OneMovePuzzle = Puzzle & { technique: Technique };

const FEWEST_SIGNS = 6;
const MOST_SIGNS = 10;

/** これより埋まった盤は、空きマスを端から見るだけで解けてしまう */
const MOST_FILLED = 26;

const integerBelow = (limit: number, random: Random): number =>
  Math.floor(random() * limit);

const shuffled = <T>(items: readonly T[], random: Random): T[] =>
  items
    .map((item) => ({ item, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item);

const columnsHold = (rows: ReadonlyArray<readonly Arrow[]>): boolean =>
  POSITIONS.every((column) => {
    const arrows = POSITIONS.map((row) => rows[row]?.[column] ?? null);
    return (
      countOf(arrows, 'up') <= HALF &&
      countOf(arrows, 'down') <= HALF &&
      runsIn(arrows).length === 0
    );
  });

const fillRows = (
  rows: ReadonlyArray<readonly Arrow[]>,
  random: Random,
): ReadonlyArray<readonly Arrow[]> | null => {
  if (rows.length === SIZE) return rows;
  for (const pattern of shuffled(PATTERNS, random)) {
    const next = [...rows, pattern];
    const filled = columnsHold(next) ? fillRows(next, random) : null;
    if (filled !== null) return filled;
  }
  return null;
};

const isSolvable = (board: Board, signs: readonly Sign[]): boolean => {
  const current = [...board];
  for (;;) {
    const settled = settledCells(current, signs);
    if (settled.size === 0) return current.every((arrow) => arrow !== null);
    for (const [cell, arrow] of settled) current[cell] = arrow;
  }
};

/** 1列ずつ見ていくだけで最後まで解ける問題。そう解けるので、答えは必ず1つになる */
const createPuzzle = (random: Random): Puzzle => {
  const solution = (fillRows([], random) ?? []).flat();
  const edges = LINES.flatMap(({ cells }) =>
    cells.slice(1).map((second, index) => ({
      first: cells[index] ?? second,
      second,
    })),
  );
  const signs = shuffled(edges, random)
    .slice(
      0,
      FEWEST_SIGNS + integerBelow(MOST_SIGNS - FEWEST_SIGNS + 1, random),
    )
    .map(({ first, second }) => ({
      first,
      second,
      relation: relationOf(solution[first], solution[second]),
    }));
  const board: Array<Arrow | null> = [...solution];
  for (const cell of shuffled([...solution.keys()], random)) {
    board[cell] = null;
    if (!isSolvable(board, signs)) board[cell] = solution[cell] ?? null;
  }
  return { board, signs, solution };
};

/** 解いていく途中で、渡した考え方だけで次の1マスが決まる盤面を集める */
const oneMoveBoards = (
  { board, signs }: Puzzle,
  technique: Technique,
  random: Random,
): Board[] => {
  const boards: Board[] = [];
  const current = [...board];
  for (;;) {
    const reasons = easiestReasons(current, signs);
    const next = reasons[integerBelow(reasons.length, random)];
    if (next === undefined) return boards;
    if (
      next.technique === technique &&
      current.filter((arrow) => arrow !== null).length <= MOST_FILLED &&
      settledCells(current, signs).size === 1
    ) {
      boards.push([...current]);
    }
    current[next.cell] = next.arrow;
  }
};

/**
 * 次に決まるマスが1つだけで、それが渡した考え方で決まる問題を作る。
 * もっとやさしい考え方では、どのマスも決まらない。
 */
export const createOneMovePuzzle = (
  technique: Technique,
  random: Random = Math.random,
): OneMovePuzzle => {
  for (;;) {
    const puzzle = createPuzzle(random);
    const boards = oneMoveBoards(puzzle, technique, random);
    const board = boards[integerBelow(boards.length, random)];
    if (board !== undefined) return { ...puzzle, board, technique };
  }
};
