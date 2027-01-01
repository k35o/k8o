import type { Board, Line } from '@repo/spin-sense';
import { expect } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { Explanation } from './explanation';

const TOP_ROW: Line = { direction: 'row', cells: [0, 1, 2, 3, 4, 5] };

const FIRST_COLUMN: Line = {
  direction: 'column',
  cells: [0, 6, 12, 18, 24, 30],
};

const EMPTY: Board = Array.from({ length: 36 }, () => null);

const meta = preview.meta({ component: Explanation });

export const Primary = meta.story({
  args: {
    board: EMPTY.with(0, 'up').with(1, 'up'),
    signs: [],
    reason: { technique: 'pair', cell: 2, arrow: 'down', line: TOP_ROW },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText(
        '↑が2つ並んでいます。ここも↑だと3つ続いてしまうので、↓に決まります。',
      ),
    ).toBeVisible();
  },
});

export const ByOppositeSign = meta.story({
  args: {
    board: EMPTY.with(0, 'up'),
    signs: [{ first: 0, second: 1, relation: 'opposite' }],
    reason: {
      technique: 'sign',
      relation: 'opposite',
      cell: 1,
      arrow: 'down',
      line: TOP_ROW,
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('× でつながったマスが↑なので、ここは逆の↓です。'),
    ).toBeVisible();
  },
});

// ↑↓□□↑ の下の端に↑を入れると、あいだの3つが↓になる
export const ByRunInColumn = meta.story({
  args: {
    board: EMPTY.with(0, 'up').with(6, 'down').with(24, 'up'),
    signs: [],
    reason: {
      technique: 'run',
      cell: 30,
      arrow: 'down',
      line: FIRST_COLUMN,
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText(
        '点線のマスに↑を入れてみると、残りは図のように決まり、同じ矢印が3つ続いてしまいます。だから↓に決まります。',
      ),
    ).toBeVisible();
  },
});

export const BySignCount = meta.story({
  args: {
    board: EMPTY.with(0, 'up').with(4, 'up').with(5, 'down'),
    signs: [{ first: 2, second: 3, relation: 'opposite' }],
    reason: {
      technique: 'sign-count',
      cell: 1,
      arrow: 'down',
      line: TOP_ROW,
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText(
        '点線のマスに↑を入れてみると、残りをどう埋めても、↑が4つ以上になってしまいます（図は一例です）。だから↓に決まります。',
      ),
    ).toBeVisible();
  },
});
