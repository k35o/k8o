import { contradictionOf, flip } from '@repo/spin-sense';
import type {
  Arrow,
  Board,
  Contradiction,
  Reason,
  Sign,
} from '@repo/spin-sense';
import type { FC } from 'react';

import { TechniqueFigure } from '../technique-figure/technique-figure';
import { TECHNIQUE_GUIDES } from '../technique-guide/technique-guide';
import type { Figure } from '../technique-guide/technique-guide';
import { TechniqueNote } from '../technique-note/technique-note';

const SYMBOL = { up: '↑', down: '↓' } as const satisfies Record<Arrow, string>;

const describeContradiction = (
  { kind, fillings }: Contradiction,
  answer: string,
  tried: string,
): string => {
  const start = `点線のマスに${tried}を入れてみると、`;
  switch (kind) {
    case 'run':
      return fillings.length > 1
        ? `${start}残りの入れ方は図の${fillings.length}通りだけです。どれも同じ矢印が3つ続いてしまうので、${answer}に決まります。`
        : `${start}残りは図のように決まり、同じ矢印が3つ続いてしまいます。だから${answer}に決まります。`;
    case 'too-many':
      return `${start}残りをどう埋めても、${tried}が4つ以上になってしまいます（図は一例です）。だから${answer}に決まります。`;
    case 'uneven':
      return `${start}残りをどう埋めても、${tried}がちょうど3つになりません（図は一例です）。だから${answer}に決まります。`;
    default: {
      const unexpected: never = kind;
      throw new Error(`知らない行き詰まり方: ${JSON.stringify(unexpected)}`);
    }
  }
};

const explain = (
  board: Board,
  signs: readonly Sign[],
  reason: Reason,
): { text: string; figures: readonly Figure[] } => {
  const answer = SYMBOL[reason.arrow];
  const other = SYMBOL[flip(reason.arrow)];
  switch (reason.technique) {
    case 'pair':
      return {
        text: `${other}が2つ並んでいます。ここも${other}だと3つ続いてしまうので、${answer}に決まります。`,
        figures: [],
      };
    case 'sandwich':
      return {
        text: `${other}と${other}にはさまれています。ここも${other}だと3つ続いてしまうので、${answer}に決まります。`,
        figures: [],
      };
    case 'sign':
      return {
        text:
          reason.relation === 'same'
            ? `= でつながったマスが${answer}なので、ここも${answer}です。`
            : `× でつながったマスが${other}なので、ここは逆の${answer}です。`,
        figures: [],
      };
    case 'count':
      return {
        text: `色のついた列には、すでに${other}が3つ入っています。残りのマスはすべて${answer}です。`,
        figures: [],
      };
    case 'run':
    case 'sign-count': {
      const contradiction = contradictionOf(board, signs, reason);
      return {
        text: describeContradiction(contradiction, answer, other),
        figures: contradiction.fillings.map(({ arrows, broken }) => ({
          relations: contradiction.relations,
          cells: arrows.map((arrow, index) => ({
            arrow,
            mark: broken.includes(index) ? 'broken' : 'none',
            isTried: reason.line.cells[index] === reason.cell,
          })),
        })),
      };
    }
    default: {
      const unexpected: never = reason;
      throw new Error(`知らない考え方: ${JSON.stringify(unexpected)}`);
    }
  }
};

/** そのマスが、なぜその矢印に決まるか */
export const Explanation: FC<{
  board: Board;
  signs: readonly Sign[];
  reason: Reason;
}> = ({ board, signs, reason }) => {
  const { text, figures } = explain(board, signs, reason);
  return (
    <TechniqueNote name={TECHNIQUE_GUIDES[reason.technique].name}>
      <p>{text}</p>
      {figures.length > 0 && (
        <TechniqueFigure direction={reason.line.direction} figures={figures} />
      )}
    </TechniqueNote>
  );
};
