export type Arrow = 'up' | 'down';

/** 左上から右へ数えた36マス。null は空き */
export type Board = ReadonlyArray<Arrow | null>;

export type Relation = 'same' | 'opposite';

/** 隣り合う2マスをつなぐ記号。second は first の右か下 */
export type Sign = { first: number; second: number; relation: Relation };

export type Line = {
  direction: 'row' | 'column';
  cells: readonly number[];
};

export const SIZE = 6;

/** 1本の列に入る、同じ矢印の数 */
export const HALF = SIZE / 2;

export const POSITIONS: readonly number[] = Array.from(
  { length: SIZE },
  (_, index) => index,
);

export const LINES: readonly Line[] = [
  ...POSITIONS.map((row): Line => ({
    direction: 'row',
    cells: POSITIONS.map((column) => row * SIZE + column),
  })),
  ...POSITIONS.map((column): Line => ({
    direction: 'column',
    cells: POSITIONS.map((row) => row * SIZE + column),
  })),
];

export const flip = (arrow: Arrow): Arrow => (arrow === 'up' ? 'down' : 'up');

export const arrowsOn = (board: Board, line: Line): Array<Arrow | null> =>
  line.cells.map((cell) => board[cell] ?? null);

export const relationBetween = (
  signs: readonly Sign[],
  first: number,
  second: number,
): Relation | null =>
  signs.find((sign) => sign.first === first && sign.second === second)
    ?.relation ?? null;

/** 列の隣り合う2マスごとの記号。i 番目は、i と i + 1 のあいだ */
export const relationsOn = (
  signs: readonly Sign[],
  { cells }: Line,
): Array<Relation | null> =>
  cells
    .slice(1)
    .map((second, index) =>
      relationBetween(signs, cells[index] ?? second, second),
    );

export const relationOf = (
  first: Arrow | undefined,
  second: Arrow | undefined,
): Relation => (first === second ? 'same' : 'opposite');

/** すでに入っている矢印と、渡した記号に合う並びか */
export const fits = (
  filling: readonly Arrow[],
  given: ReadonlyArray<Arrow | null>,
  relations: ReadonlyArray<Relation | null>,
): boolean =>
  filling.every((arrow, index) => {
    const placed = given[index] ?? null;
    return placed === null || placed === arrow;
  }) &&
  relations.every(
    (relation, index) =>
      relation === null ||
      relation === relationOf(filling[index], filling[index + 1]),
  );

/** 1本の列の埋め方すべて。数と続き方のルールは見ない */
export const FILLINGS: ReadonlyArray<readonly Arrow[]> = Array.from(
  { length: 2 ** SIZE },
  (_, bits) =>
    POSITIONS.map((index): Arrow => ((bits >> index) & 1 ? 'down' : 'up')),
);

/** 同じ矢印が3つ以上続いている位置 */
export const runsIn = (
  filling: ReadonlyArray<Arrow | null>,
): readonly number[] =>
  POSITIONS.filter((index) =>
    [index - 2, index - 1, index].some((start) => {
      const arrow = filling[start] ?? null;
      return (
        arrow !== null &&
        filling[start + 1] === arrow &&
        filling[start + 2] === arrow
      );
    }),
  );

export const countOf = (
  arrows: ReadonlyArray<Arrow | null>,
  arrow: Arrow,
): number => arrows.filter((candidate) => candidate === arrow).length;

/** ルールに合う並び */
export const PATTERNS: ReadonlyArray<readonly Arrow[]> = FILLINGS.filter(
  (filling) => countOf(filling, 'up') === HALF && runsIn(filling).length === 0,
);
