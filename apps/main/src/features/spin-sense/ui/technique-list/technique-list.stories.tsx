import { expect, fn, within } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { TechniqueList } from './technique-list';

const meta = preview.meta({
  component: TechniqueList,
  args: { selected: 'normal', attempts: [], onSelect: fn() },
});

export const Primary = meta.story();

export const SelectsTechnique = meta.story({
  args: { selected: 'pair' },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole('button', { name: /^2つ並び/u }),
    ).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(
      canvas.getByRole('button', { name: /^サンドイッチ/u }),
    );
    await expect(args.onSelect).toHaveBeenCalledExactlyOnceWith('sandwich');
  },
});

// 時間がかかっていても、一度も間違えていなければ苦手とは言わない
export const AllCorrect = meta.story({
  args: {
    attempts: [
      { technique: 'pair', seconds: 2, missed: false },
      { technique: 'sandwich', seconds: 40, missed: false },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('正解率100%')).toHaveLength(2);
    await expect(canvas.queryByText('苦手')).not.toBeInTheDocument();
  },
});

export const MarksWeakest = meta.story({
  args: {
    attempts: [
      { technique: 'pair', seconds: 2, missed: false },
      { technique: 'sandwich', seconds: 4, missed: true },
      { technique: 'sandwich', seconds: 6, missed: false },
    ],
  },
  play: async ({ canvas }) => {
    const weakest = canvas.getByText('苦手').closest('button');
    await expect(weakest).not.toBeNull();
    await expect(
      within(weakest as HTMLElement).getByText('サンドイッチ'),
    ).toBeVisible();
    await expect(
      within(weakest as HTMLElement).getByText('平均5.0秒'),
    ).toBeVisible();
    await expect(
      within(weakest as HTMLElement).getByText('正解率50%'),
    ).toBeVisible();
  },
});
