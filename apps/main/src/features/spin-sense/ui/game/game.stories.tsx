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

/** ボタンが入れ替わった直後は押しても効かないので、少し待ってから進む */
const goNext = async (
  canvasElement: HTMLElement,
  userEvent: { click: (element: Element) => Promise<void> },
): Promise<void> => {
  await new Promise((resolve) => {
    setTimeout(resolve, 600);
  });
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: '次の問題へ' }),
  );
};

const statOf = (canvasElement: HTMLElement, term: string): string | null =>
  within(canvasElement).getByText(term).nextElementSibling?.textContent ?? null;

const UNSOLVED =
  '.udu...dud...duud.uuddududdududuud..,8-14=,14-20x,19-25x,16-22x,7-13=,8-9x,21-27x,7-8x,5-11=';
const OTHER_UNSOLVED =
  '.dud.uuuddud..du....ud...udu...duud.,14-20x,23-29=,5-11x,12-18x,10-11x,22-23x,28-34x,25-26x,8-9=,3-9=';

const boardOf = (canvasElement: HTMLElement): Array<string | null> =>
  within(gridOf(canvasElement))
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));

const historyOf = (canvasElement: HTMLElement): HTMLElement[] =>
  within(
    within(canvasElement).getByRole('region', { name: '履歴' }),
  ).queryAllByRole('button');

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

// ↓を入れたあと、少し迷ってからでも取り消せる
export const CancelsAfterDown = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    const cell = emptyCells(canvasElement)[0] as HTMLElement;
    await userEvent.click(cell);
    await userEvent.click(cell);
    await expect(
      canvas.getByText('もう一度押すと、空きに戻ります。'),
    ).toBeVisible();
    await new Promise((resolve) => {
      setTimeout(resolve, 700);
    });
    await userEvent.click(cell);
    await expect(cell).toHaveAccessibleName(/、空き/u);

    await new Promise((resolve) => {
      setTimeout(resolve, 1200);
    });
    await expect(titleOf(canvasElement)).toBe('決まるマスはどこ？');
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

    await goNext(canvasElement, userEvent);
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

// 読み込み直したときは、解いている途中の問題から始める
export const ResumesAfterReload = meta.story({
  beforeEach: () => {
    store({
      hasSeenTutorial: true,
      history: [{ puzzle: UNSOLVED, missed: true }],
    });
  },
  play: async ({ canvasElement, userEvent }) => {
    await solve(canvasElement, userEvent);
    await goNext(canvasElement, userEvent);

    // 別の問題から始めていれば、2件になる
    await expect(historyOf(canvasElement)).toHaveLength(1);
    // 読み込み直す前に間違えていた問題は、一発正解にしない
    await expect(historyOf(canvasElement)[0]).toHaveAccessibleName(
      /^1つ前の問題\s*正解/u,
    );
  },
});

// 「別の問題」で送った問題にも、履歴から戻れる
export const ResumesFromHistory = meta.story({
  beforeEach: () => {
    store({
      hasSeenTutorial: true,
      history: [
        { puzzle: UNSOLVED, missed: false },
        { puzzle: OTHER_UNSOLVED, missed: false },
      ],
    });
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const first = boardOf(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: '別の問題' }));
    await expect(boardOf(canvasElement)).not.toStrictEqual(first);

    await userEvent.click(historyOf(canvasElement)[0] as HTMLElement);
    await expect(boardOf(canvasElement)).toStrictEqual(first);
    await expect(historyOf(canvasElement)).toHaveLength(2);
  },
});

// 取り消すつもりの押しが判定に間に合わなくても、次の問題へ飛ばさない
export const IgnoresPressRightAfterSolved = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    await solve(canvasElement, userEvent);
    await expect(
      canvas.getByRole('button', { name: '次の問題へ' }),
    ).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(titleOf(canvasElement)).toBe('正解！');
  },
});

// 「次の問題へ」を続けて2回押しても、同じ場所に出るボタンは押されない
export const IgnoresSecondPressOfNext = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    await solve(canvasElement, userEvent);
    await goNext(canvasElement, userEvent);
    await userEvent.click(canvas.getByRole('button', { name: 'ヒント' }));
    await expect(canvas.getByRole('button', { name: 'ヒント' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: '別の問題' }));
    await expect(historyOf(canvasElement)).toHaveLength(1);

    await new Promise((resolve) => {
      setTimeout(resolve, 600);
    });
    await userEvent.click(canvas.getByRole('button', { name: 'ヒント' }));
    await expect(
      canvas.getByRole('button', { name: 'もっとヒント' }),
    ).toBeVisible();
  },
});

// 履歴で答えを見返していた時間は、解くのにかかった時間に入れない
export const PausesWhileReviewing = meta.story({
  beforeEach: () => {
    store({
      hasSeenTutorial: true,
      history: [
        { puzzle: UNSOLVED, missed: false },
        { puzzle: OTHER_UNSOLVED, missed: false, seconds: 3 },
      ],
    });
  },
  play: async ({ canvasElement, userEvent }) => {
    const cell = emptyCells(canvasElement)[0] as HTMLElement;
    await userEvent.click(cell);
    await userEvent.click(historyOf(canvasElement)[0] as HTMLElement);
    const dialog = await screen.findByRole('dialog', {
      name: '前に解いた問題',
    });
    await new Promise((resolve) => {
      setTimeout(resolve, 3000);
    });
    // 開く前に押した矢印も、ダイアログの裏で判定しない
    await expect(titleOf(canvasElement)).toBe('決まるマスはどこ？');
    await userEvent.click(
      within(dialog).getByRole('button', { name: '閉じる' }),
    );
    await waitFor(async () => {
      await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    await solve(canvasElement, userEvent);
    const seconds = within(
      within(canvasElement).getByRole('region', { name: '盤面' }),
    ).getByText(/^[\d.]+秒$/u).textContent;
    await expect(Number.parseFloat(seconds)).toBeLessThan(3);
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
