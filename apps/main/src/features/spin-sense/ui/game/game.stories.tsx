import { expect, screen, waitFor, within } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { practiceState } from '../practice/practice-state';
import { Game } from './game';

/** ブラウザに残っている成績。渡さなければ、はじめて開いたとき */
const store = (values: object | null): void => {
  if (values === null) localStorage.removeItem(practiceState.storageKey);
  else localStorage.setItem(practiceState.storageKey, JSON.stringify(values));
};

const meta = preview.meta({
  component: Game,
  // 出題とかかった秒数が毎回変わるので、VRT の対象外にする
  parameters: { vrt: { skip: true } },
  beforeEach: () => {
    store({ hasSeenTutorial: true });
    return () => {
      store(null);
    };
  },
});

type Keyboard = { keyboard: (text: string) => Promise<void> };

const gridOf = (canvasElement: HTMLElement): HTMLElement =>
  within(canvasElement).getByRole('grid', { name: /^6×6の盤面/u });

const emptyCells = (canvasElement: HTMLElement): HTMLElement[] =>
  within(gridOf(canvasElement)).getAllByRole('button', { name: /、空き/u });

const titleOf = (canvasElement: HTMLElement): string =>
  within(canvasElement).getByText(
    /^(?:正解！|ここはまだ決まりません|おしい！向きが逆です|決まるマスはどこ？)$/u,
  ).textContent;

/** 空きマスを端から試し、正解するまで続ける。盤の中身は見ずに、画面の返事だけで進める */
const solve = async (
  canvasElement: HTMLElement,
  userEvent: Keyboard,
): Promise<void> => {
  for (const cell of emptyCells(canvasElement)) {
    cell.focus();
    await userEvent.keyboard('1');
    if (titleOf(canvasElement) === 'おしい！向きが逆です') {
      await userEvent.keyboard('2');
    }
    if (titleOf(canvasElement) === '正解！') return;
  }
  throw new Error('どの空きマスも正解にならない');
};

const statOf = (canvasElement: HTMLElement, term: string): string | null =>
  within(canvasElement).getByText(term).nextElementSibling?.textContent ?? null;

const boardOf = (canvasElement: HTMLElement): Array<string | null> =>
  within(gridOf(canvasElement))
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));

export const Primary = meta.story({
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('決まるマスはどこ？')).toBeVisible();
    // 解く前に、どの考え方で解くかを見せない
    await expect(
      within(canvas.getByRole('region', { name: '盤面' })).queryByText(
        '2つ並び',
      ),
    ).not.toBeInTheDocument();
    await expect(
      within(gridOf(canvasElement)).getAllByRole('gridcell'),
    ).toHaveLength(36);
    await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  },
});

// はじめてのときだけ遊び方を開き、閉じたことを覚える
export const OpensTutorialAtFirst = meta.story({
  beforeEach: () => {
    store(null);
  },
  play: async ({ canvas, userEvent }) => {
    const dialog = await screen.findByRole('dialog', { name: '遊び方' });
    await userEvent.click(
      within(dialog).getByRole('button', { name: '閉じる' }),
    );
    await waitFor(async () => {
      await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    await waitFor(async () => {
      await expect(localStorage.getItem(practiceState.storageKey)).toContain(
        '"hasSeenTutorial":true',
      );
    });

    await userEvent.click(canvas.getByRole('button', { name: '遊び方' }));
    const title = await screen.findByRole('heading', { name: '6×6の盤面です' });
    await waitFor(async () => {
      await expect(title).toBeVisible();
    });
  },
});

// 押すたびに 空き→↑→↓→空き と変わり、空きに戻せば判定しない
export const PressTurnsArrow = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const cell = emptyCells(canvasElement)[0] as HTMLElement;
    const before = titleOf(canvasElement);

    await userEvent.click(cell);
    await expect(cell).toHaveAccessibleName(/、上向き/u);
    await userEvent.click(cell);
    await expect(cell).toHaveAccessibleName(/、下向き/u);
    await userEvent.click(cell);
    await expect(cell).toHaveAccessibleName(/、空き/u);

    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
    await expect(titleOf(canvasElement)).toBe(before);
  },
});

export const JudgesAfterPause = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const before = titleOf(canvasElement);
    await userEvent.click(emptyCells(canvasElement)[0] as HTMLElement);
    await expect(titleOf(canvasElement)).toBe(before);
    await waitFor(
      async () => {
        await expect(titleOf(canvasElement)).not.toBe(before);
      },
      { timeout: 3000 },
    );
  },
});

export const SolvesAndGoesNext = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    await solve(canvasElement, userEvent);

    await expect(statOf(canvasElement, '解いた問題')).toBe('1');
    await expect(canvas.getByText(/に決まります。$/u)).toBeVisible();
    const next = canvas.getByRole('button', { name: '次の問題へ' });
    await expect(next).toHaveFocus();

    await userEvent.click(next);
    await expect(titleOf(canvasElement)).not.toBe('正解！');
    await expect(gridOf(canvasElement)).toContainElement(
      document.activeElement as HTMLElement,
    );
  },
});

// 正解したあとに盤面を押しても、問題を変えない
export const KeepsSolvedBoard = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    await solve(canvasElement, userEvent);
    const before = boardOf(canvasElement);

    await new Promise((resolve) => {
      setTimeout(resolve, 600);
    });
    await userEvent.click(emptyCells(canvasElement)[0] as HTMLElement);

    await expect(titleOf(canvasElement)).toBe('正解！');
    await expect(boardOf(canvasElement)).toStrictEqual(before);
  },
});

// ヒントは、考え方、列、答えの順に見せる。見た問題は正解率に入らない
export const HintsOpenInOrder = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'ヒント' }));
    await expect(
      canvas.getByText('この考え方で解けます。同じところを探してみましょう。'),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'もっとヒント' }));
    await expect(
      canvas.getByText('色のついた列に注目してください。'),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: '答えを見る' }));
    await expect(canvas.getByText(/に決まります。$/u)).toBeVisible();

    // 前に出したヒントも残す
    await expect(
      canvas.getByText('この考え方で解けます。同じところを探してみましょう。'),
    ).toBeVisible();
    await expect(
      canvas.getByText('色のついた列に注目してください。'),
    ).toBeVisible();

    await solve(canvasElement, userEvent);
    await expect(canvas.getByText('正解率0%')).toBeVisible();
    await expect(statOf(canvasElement, '連続正解')).toBe('0');
  },
});

// 選んだ難易度は、読み込み直しても変わらないように残す
export const ChangesLevel = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'むずかしい' }));
    const board = within(canvas.getByRole('region', { name: '盤面' }));
    await userEvent.click(board.getByRole('button', { name: 'ヒント' }));
    await expect(
      board.getByText(/^(?:残りが3つ続く|空きマスの = と ×)$/u),
    ).toBeVisible();
    await waitFor(async () => {
      await expect(localStorage.getItem(practiceState.storageKey)).toContain(
        '"practice":"hard"',
      );
    });
  },
});

export const PracticesOneTechnique = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: /^3つそろったら/u }),
    );
    const board = within(canvas.getByRole('region', { name: '盤面' }));
    await userEvent.click(board.getByRole('button', { name: 'ヒント' }));
    await expect(board.getByText('3つそろったら')).toBeVisible();

    await userEvent.click(board.getByRole('button', { name: '別の問題' }));
    await expect(board.queryByText('3つそろったら')).not.toBeInTheDocument();
    await userEvent.click(board.getByRole('button', { name: 'ヒント' }));
    await expect(board.getByText('3つそろったら')).toBeVisible();
  },
});
