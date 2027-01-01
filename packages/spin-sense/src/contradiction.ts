import {
  arrowsOn,
  countOf,
  FILLINGS,
  fits,
  flip,
  HALF,
  POSITIONS,
  relationsOn,
  runsIn,
} from './board.ts';
import type { Arrow, Board, Relation, Sign } from './board.ts';
import type { Reason } from './techniques.ts';

/** 列の埋め方と、その中でルールに反している位置 */
export type Filling = {
  arrows: readonly Arrow[];
  broken: readonly number[];
};

/**
 * 逆の矢印を入れたときの行き詰まり方。
 * - run: 3つずつにすると、どう埋めても同じ矢印が3つ続く。fillings はその埋め方すべて
 * - too-many: どう埋めても、逆の矢印が4つ以上になる。fillings は一例
 * - uneven: どう埋めても、逆の矢印がちょうど3つにならない。fillings は一例
 */
export type Contradiction = {
  kind: 'run' | 'too-many' | 'uneven';
  fillings: readonly Filling[];
  relations: ReadonlyArray<Relation | null>;
};

/** 答えと逆の矢印を入れると、その列がどう行き詰まるか */
export const contradictionOf = (
  board: Board,
  signs: readonly Sign[],
  { cell, arrow, line, technique }: Reason,
): Contradiction => {
  const tried = flip(arrow);
  const given = arrowsOn(board, line).map((placed, index) =>
    line.cells[index] === cell ? tried : placed,
  );
  // 記号を見なくても決まる列では、使わない記号を図に出さない
  const relations = technique === 'run' ? [] : relationsOn(signs, line);
  const fillings = FILLINGS.filter((filling) =>
    fits(filling, given, relations),
  );
  const even = fillings.filter((filling) => countOf(filling, tried) === HALF);
  if (even.length > 0) {
    return {
      kind: 'run',
      fillings: even.map((arrows) => ({ arrows, broken: runsIn(arrows) })),
      relations,
    };
  }
  return {
    kind: fillings.every((filling) => countOf(filling, tried) > HALF)
      ? 'too-many'
      : 'uneven',
    fillings: fillings.slice(0, 1).map((arrows) => ({
      arrows,
      broken: POSITIONS.filter((index) => arrows[index] === tried),
    })),
    relations,
  };
};
