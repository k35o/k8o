import type { Arrow, Sign } from '@repo/spin-sense';

const ARROWS: Readonly<Record<string, Arrow>> = { u: 'up', d: 'down' };

/** u が↑、d が↓、. が空き */
const boardOf = (rows: readonly string[]): Array<Arrow | null> =>
  rows.flatMap((row) => Array.from(row, (letter) => ARROWS[letter] ?? null));

export const TUTORIAL_BOARD = boardOf([
  '..d...',
  '......',
  '.d....',
  '......',
  'uu...d',
  '...u..',
]);

const SOLUTION = boardOf([
  'dudduu',
  'ududud',
  'dduudu',
  'dududu',
  'uuddud',
  'uduudd',
]);

export const TUTORIAL_SIGNS: readonly Sign[] = [
  { first: 0, second: 6, relation: 'opposite' },
  { first: 24, second: 25, relation: 'same' },
  { first: 21, second: 27, relation: 'opposite' },
  { first: 16, second: 17, relation: 'opposite' },
  { first: 4, second: 10, relation: 'same' },
  { first: 14, second: 20, relation: 'opposite' },
  { first: 28, second: 34, relation: 'opposite' },
  { first: 27, second: 28, relation: 'opposite' },
  { first: 30, second: 31, relation: 'opposite' },
];

/** 最後に押してもらうマス。左の2つが↑なので、↓に決まる */
export const TUTORIAL_CELL = 26;

type Step = {
  title: string;
  text: string;
  board: ReadonlyArray<Arrow | null>;
  highlighted: readonly number[];
  broken: readonly number[];
  /** 決まるマスを枠で示すか */
  isAimed: boolean;
};

const PAIR = [24, 25];

export const TUTORIAL_STEPS = [
  {
    title: '6×6の盤面です',
    text: '空いているマスに、↑か↓を1つずつ入れていくパズルです。ルールは3つだけ。順番に見ていきましょう。',
    board: TUTORIAL_BOARD,
    highlighted: [],
    broken: [],
    isAimed: false,
  },
  {
    title: '↑と↓は3つずつ',
    text: 'すべて埋めると、こうなります。タテ列にもヨコ列にも、↑と↓が3つずつ入ります。',
    board: SOLUTION,
    highlighted: [0, 6, 12, 18, 24, 30, 25, 26, 27, 28, 29],
    broken: [],
    isAimed: false,
  },
  {
    title: '続けてよいのは2つまで',
    text: '同じ矢印を3つ以上続けてはいけません。赤いマスは↑が3つ続いているので、まちがいです。',
    board: SOLUTION.with(TUTORIAL_CELL, 'up'),
    highlighted: [],
    broken: [24, 25, 26],
    isAimed: false,
  },
  {
    title: '= は同じ、× は逆',
    text: '= でつながった2マスには同じ矢印、× でつながった2マスには逆の矢印が入ります。',
    board: SOLUTION,
    highlighted: [24, 25, 27, 28],
    broken: [],
    isAimed: false,
  },
  {
    title: '見つけるのは1マスだけ',
    text: 'すべて埋めなくても、決まるマスを1つ見つければ正解です。枠のついたマスには、↑と↓のどちらが入るでしょう？',
    board: TUTORIAL_BOARD,
    highlighted: PAIR,
    broken: [],
    isAimed: true,
  },
  {
    title: '答えを入れてみましょう',
    text: '↑を入れると3つ続いてしまうので、↓に決まります。枠のついたマスを押すと↑、もう一度押すと↓が入ります。',
    board: TUTORIAL_BOARD,
    highlighted: PAIR,
    broken: [],
    isAimed: true,
  },
] as const satisfies readonly Step[];
