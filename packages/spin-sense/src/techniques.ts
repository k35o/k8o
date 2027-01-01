import {
  arrowsOn,
  countOf,
  fits,
  flip,
  HALF,
  LINES,
  PATTERNS,
  POSITIONS,
  relationsOn,
} from './board.ts';
import type { Arrow, Board, Line, Relation, Sign } from './board.ts';

/** 考え方。やさしい順 */
export const TECHNIQUES = [
  'pair',
  'sandwich',
  'sign',
  'count',
  'run',
  'sign-count',
] as const;

export type Technique = (typeof TECHNIQUES)[number];

/** そのマスの矢印が決まる理由 */
export type Reason = { cell: number; arrow: Arrow; line: Line } & (
  | { technique: 'sign'; relation: Relation }
  | { technique: Exclude<Technique, 'sign'> }
);

type Found = { index: number; arrow: Arrow };

type Look = {
  arrows: ReadonlyArray<Arrow | null>;
  relations: ReadonlyArray<Relation | null>;
};

const isEmpty = ({ arrows }: Look, index: number): boolean =>
  arrows[index] === null;

const findPairs = (look: Look): Found[] =>
  POSITIONS.flatMap((index) => {
    const arrow = look.arrows[index] ?? null;
    if (arrow === null || look.arrows[index + 1] !== arrow) return [];
    return [index - 1, index + 2]
      .filter((side) => isEmpty(look, side))
      .map((side) => ({ index: side, arrow: flip(arrow) }));
  });

const findSandwiches = (look: Look): Found[] =>
  POSITIONS.flatMap((index) => {
    const arrow = look.arrows[index - 1] ?? null;
    return arrow !== null &&
      look.arrows[index + 1] === arrow &&
      isEmpty(look, index)
      ? [{ index, arrow: flip(arrow) }]
      : [];
  });

const findSigns = (look: Look): Array<Found & { relation: Relation }> =>
  look.relations.flatMap((relation, index) => {
    if (relation === null) return [];
    return [
      { from: index, to: index + 1 },
      { from: index + 1, to: index },
    ].flatMap(({ from, to }) => {
      const arrow = look.arrows[from] ?? null;
      return arrow !== null && isEmpty(look, to)
        ? [
            {
              index: to,
              arrow: relation === 'same' ? arrow : flip(arrow),
              relation,
            },
          ]
        : [];
    });
  });

const findCounts = (look: Look): Found[] =>
  (['up', 'down'] as const)
    .filter((arrow) => countOf(look.arrows, arrow) === HALF)
    .flatMap((arrow) =>
      POSITIONS.filter((index) => isEmpty(look, index)).map((index) => ({
        index,
        arrow: flip(arrow),
      })),
    );

/** 入れられる並びを全部見て、どれでも同じ矢印になるマス */
const findCommon = (look: Look): Found[] => {
  const [first, ...rest] = PATTERNS.filter((pattern) =>
    fits(pattern, look.arrows, look.relations),
  );
  if (first === undefined) return [];
  return first.flatMap((arrow, index) =>
    isEmpty(look, index) && rest.every((pattern) => pattern[index] === arrow)
      ? [{ index, arrow }]
      : [],
  );
};

const FINDERS = {
  pair: findPairs,
  sandwich: findSandwiches,
  count: findCounts,
  run: (look) => findCommon({ ...look, relations: [] }),
  'sign-count': findCommon,
} as const satisfies Record<
  Exclude<Technique, 'sign'>,
  (look: Look) => Found[]
>;

const reasonsOn = (
  technique: Technique,
  board: Board,
  signs: readonly Sign[],
  line: Line,
): Reason[] => {
  const look: Look = {
    arrows: arrowsOn(board, line),
    relations: relationsOn(signs, line),
  };
  const cellAt = (index: number): number => line.cells[index] ?? 0;
  if (technique === 'sign') {
    return findSigns(look).map(({ index, arrow, relation }) => ({
      technique,
      cell: cellAt(index),
      arrow,
      line,
      relation,
    }));
  }
  return FINDERS[technique](look).map(({ index, arrow }) => ({
    technique,
    cell: cellAt(index),
    arrow,
    line,
  }));
};

/** いちばんやさしい考え方で決まるマスすべて */
export const easiestReasons = (
  board: Board,
  signs: readonly Sign[],
): readonly Reason[] => {
  for (const technique of TECHNIQUES) {
    const reasons = LINES.flatMap((line) =>
      reasonsOn(technique, board, signs, line),
    );
    if (reasons.length > 0) return reasons;
  }
  return [];
};

/** いちばんやさしい考え方で決まるマスを1つ。どこも決まらなければ null */
export const easiestReason = (
  board: Board,
  signs: readonly Sign[],
): Reason | null => easiestReasons(board, signs)[0] ?? null;

/** そのマスが今決まる理由を、やさしい考え方から探す。まだ決まらなければ null */
export const reasonFor = (
  board: Board,
  signs: readonly Sign[],
  cell: number,
): Reason | null => {
  const lines = LINES.filter(({ cells }) => cells.includes(cell));
  for (const technique of TECHNIQUES) {
    const reason = lines
      .flatMap((line) => reasonsOn(technique, board, signs, line))
      .find((candidate) => candidate.cell === cell);
    if (reason !== undefined) return reason;
  }
  return null;
};

/** 今決まるマスすべてと、入る矢印 */
export const settledCells = (
  board: Board,
  signs: readonly Sign[],
): ReadonlyMap<number, Arrow> =>
  new Map(
    LINES.flatMap((line) => reasonsOn('sign-count', board, signs, line)).map(
      ({ cell, arrow }) => [cell, arrow],
    ),
  );
