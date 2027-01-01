import type { Arrow, Relation, Technique } from '@repo/spin-sense';

type FigureCell = {
  arrow: Arrow | null;
  /** settled は決まるマス、broken はルールに反するマス */
  mark: 'none' | 'settled' | 'broken';
  /** ためしに入れてみたマス */
  isTried: boolean;
};

/** 1本の列の図。relations の i 番目は、i と i + 1 のマスのあいだの記号 */
export type Figure = {
  cells: readonly FigureCell[];
  relations: ReadonlyArray<Relation | null>;
};

type Guide = { name: string; text: string; figures: readonly Figure[] };

const cell = (
  arrow: Arrow | null,
  mark: FigureCell['mark'] = 'none',
  isTried = false,
): FigureCell => ({ arrow, mark, isTried });

const UP = cell('up');
const DOWN = cell('down');
const EMPTY = cell(null);
const SETTLED_UP = cell('up', 'settled');
const SETTLED_DOWN = cell('down', 'settled');
const BROKEN_DOWN = cell('down', 'broken');
const TRIED_UP = cell('up', 'none', true);

export const TECHNIQUE_GUIDES = {
  pair: {
    name: '2つ並び',
    text: '同じ矢印が2つ並んでいたら、その両どなりには逆の矢印が入ります。',
    figures: [{ cells: [SETTLED_DOWN, UP, UP, SETTLED_DOWN], relations: [] }],
  },
  sandwich: {
    name: 'サンドイッチ',
    text: '同じ矢印にはさまれたマスには、逆の矢印が入ります。',
    figures: [{ cells: [UP, SETTLED_DOWN, UP], relations: [] }],
  },
  sign: {
    name: '= と ×',
    text: '片方の矢印がわかれば、もう片方もわかります。= なら同じ矢印、× なら逆の矢印です。',
    figures: [
      { cells: [UP, SETTLED_UP], relations: ['same'] },
      { cells: [UP, SETTLED_DOWN], relations: ['opposite'] },
    ],
  },
  count: {
    name: '3つそろったら',
    text: '1つの列に↑が3つ入ったら、残りのマスはすべて↓です。↓が3つなら、残りは↑です。',
    figures: [
      {
        cells: [UP, DOWN, UP, SETTLED_DOWN, SETTLED_DOWN, UP],
        relations: [],
      },
    ],
  },
  run: {
    name: '残りが3つ続く',
    text: '↑があと1つで3つになる列です。点線のマスに↑を入れてみると、残りがすべて↓になり、↓が3つ続いてしまいます。だから点線のマスは↓とわかります。',
    figures: [
      { cells: [UP, DOWN, EMPTY, EMPTY, UP, SETTLED_DOWN], relations: [] },
      {
        cells: [UP, BROKEN_DOWN, BROKEN_DOWN, BROKEN_DOWN, UP, TRIED_UP],
        relations: [],
      },
    ],
  },
  'sign-count': {
    name: '空きマスの = と ×',
    text: '× でつながった2マスには、↑と↓が1つずつ入ります。図の列では、それで↑が3つになるので、残りのマスは↓とわかります。',
    figures: [
      {
        cells: [UP, SETTLED_DOWN, EMPTY, EMPTY, UP, DOWN],
        relations: [null, null, 'opposite'],
      },
    ],
  },
} as const satisfies Record<Technique, Guide>;
