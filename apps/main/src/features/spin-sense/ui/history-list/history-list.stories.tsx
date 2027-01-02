import { expect, fn, screen, waitFor, within } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { HistoryList } from './history-list';

const CLEAN = {
  puzzle:
    '.udu...dud...duud.uuddududdududuud..,8-14=,14-20x,19-25x,16-22x,7-13=,8-9x,21-27x,7-8x,5-11=',
  missed: false,
  seconds: 4.21,
};
const MISSED = {
  puzzle:
    '.duud.udduuddu.d.....d....du....udu.,8-9x,26-27x,3-9=,33-34x,15-21=,28-29x',
  missed: true,
  seconds: 58.3,
};
const UNSOLVED = {
  puzzle:
    '.dud.uuuddud..du....ud...udu...duud.,14-20x,23-29=,5-11x,12-18x,10-11x,22-23x,28-34x,25-26x,8-9=,3-9=',
  missed: true,
  seconds: undefined,
};

const meta = preview.meta({
  component: HistoryList,
  args: { entries: [UNSOLVED, CLEAN, MISSED], onResume: fn(), onReview: fn() },
});

export const Primary = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole('button').map((button) => button.textContent),
    ).toStrictEqual([
      '1つ前の問題未解答続きを解く',
      '2つ前の問題一発正解4.2秒',
      '3つ前の問題正解58.3秒',
    ]);
  },
});

export const Empty = meta.story({
  args: { entries: [] },
});

// 読めない問題は並べない
export const SkipsBroken = meta.story({
  args: { entries: [{ ...CLEAN, puzzle: 'broken' }, MISSED] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('button')).toHaveLength(1);
  },
});

export const ShowsAnswer = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /58\.3秒/u }));
    const dialog = await screen.findByRole('dialog', {
      name: '前に解いた問題',
    });
    await waitFor(async () => {
      await expect(within(dialog).getByText('残りが3つ続く')).toBeVisible();
    });
    await expect(within(dialog).getByText(/に決まります。$/u)).toBeVisible();
    await expect(args.onResume).not.toHaveBeenCalled();
  },
});

// 未解答の問題は答えを見せずに、続きを解いてもらう
export const ResumesUnsolved = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /続きを解く/u }));
    await expect(args.onResume).toHaveBeenCalledExactlyOnceWith(UNSOLVED);
    await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  },
});
