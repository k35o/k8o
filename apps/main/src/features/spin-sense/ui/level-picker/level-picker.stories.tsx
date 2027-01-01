import { expect, fn } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { LevelPicker } from './level-picker';

const meta = preview.meta({
  component: LevelPicker,
  args: { selected: 'easy', onSelect: fn() },
});

export const Primary = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole('button', { name: 'やさしい' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'むずかしい' }));
    await expect(args.onSelect).toHaveBeenCalledExactlyOnceWith('hard');
  },
});

// 考え方を1つ選んでいるあいだは、どの難易度も選ばれていない
export const PracticingOneTechnique = meta.story({
  args: { selected: 'run' },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole('button')) {
      await expect(button).toHaveAttribute('aria-pressed', 'false');
    }
  },
});
