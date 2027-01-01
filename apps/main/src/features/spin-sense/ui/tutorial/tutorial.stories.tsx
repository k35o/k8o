import { expect, fn, screen, waitFor, within } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { Tutorial } from './tutorial';

const meta = preview.meta({
  component: Tutorial,
  args: { isOpen: true, onChange: fn() },
});

/** ダイアログは透明から現れるので、見えるまで待つ */
const findDialog = async (): Promise<HTMLElement> => {
  const dialog = await screen.findByRole('dialog', { name: '遊び方' });
  await waitFor(async () => {
    await expect(dialog).toBeVisible();
  });
  return dialog;
};

type Clicker = { click: (element: Element) => Promise<void> };

const openLastStep = async (userEvent: Clicker): Promise<HTMLElement> => {
  const dialog = await findDialog();
  for (const title of [
    '↑と↓は3つずつ',
    '続けてよいのは2つまで',
    '= は同じ、× は逆',
    '見つけるのは1マスだけ',
    '答えを入れてみましょう',
  ]) {
    await userEvent.click(within(dialog).getByRole('button', { name: '次へ' }));
    await expect(
      within(dialog).getByRole('heading', { name: title }),
    ).toBeVisible();
  }
  return dialog;
};

// はじめに、遊ぶものと同じ6×6の盤面を見せる
export const Primary = meta.story({
  play: async () => {
    const dialog = await findDialog();
    await expect(
      within(dialog).getByRole('heading', { name: '6×6の盤面です' }),
    ).toBeVisible();
    await expect(within(dialog).getAllByRole('gridcell')).toHaveLength(36);
  },
});

export const Rules = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ userEvent }) => {
    const dialog = await openLastStep(userEvent);
    await userEvent.click(within(dialog).getByRole('button', { name: '戻る' }));
    await expect(
      within(dialog).getByRole('heading', { name: '見つけるのは1マスだけ' }),
    ).toBeVisible();
  },
});

// 押すと↑、もう一度押すと↓になり、「はじめる」で閉じる
export const SolvesAndStarts = meta.story({
  play: async ({ args, userEvent }) => {
    const dialog = await openLastStep(userEvent);
    const cell = within(dialog).getByRole('button', { name: /^5行3列、空き/u });
    await expect(cell).toHaveFocus();

    await userEvent.click(cell);
    await expect(cell).toHaveAccessibleName(/^5行3列、上向き/u);
    await userEvent.click(cell);
    await expect(cell).toHaveAccessibleName(/^5行3列、下向き/u);

    const start = await within(dialog).findByRole(
      'button',
      { name: 'はじめる' },
      { timeout: 3000 },
    );
    await expect(
      within(dialog).getByRole('heading', { name: '正解！' }),
    ).toBeVisible();
    await expect(start).toHaveFocus();
    await userEvent.click(start);
    await expect(args.onChange).toHaveBeenLastCalledWith(false);
  },
});

export const AsksToPressAgain = meta.story({
  play: async ({ userEvent }) => {
    const dialog = await openLastStep(userEvent);
    await userEvent.click(
      within(dialog).getByRole('button', { name: /^5行3列、空き/u }),
    );
    await expect(
      await within(dialog).findByRole(
        'heading',
        { name: 'もう一度押してみましょう' },
        { timeout: 3000 },
      ),
    ).toBeVisible();
    await expect(
      within(dialog).queryByRole('button', { name: 'はじめる' }),
    ).not.toBeInTheDocument();
  },
});

// 幅の狭い画面でも、「次へ」まで一度に見え、段が進んでも動かない
export const FitsOnPhone = meta.story({
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ userEvent }) => {
    const dialog = await findDialog();
    const back = within(dialog).getByRole('button', { name: '戻る' });
    // 開くときの動きに左右されない、レイアウトの位置を見る
    const top = back.offsetTop;
    for (let step = 1; step <= 5; step++) {
      await userEvent.click(
        within(dialog).getByRole('button', { name: '次へ' }),
      );
      await expect(back.offsetTop).toBe(top);
    }
    const scrollers = [dialog, ...dialog.querySelectorAll('*')].filter(
      (element) =>
        element.scrollHeight > element.clientHeight &&
        getComputedStyle(element).overflowY === 'auto',
    );
    await expect(scrollers).toHaveLength(0);
  },
});
