import { expect } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { NotFound } from './not-found';

const meta = preview.meta({
  component: NotFound,
});

export const Light = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', {
        level: 2,
        name: 'ページが見つかりませんでした',
      }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('link', { name: 'トップへ戻る' }),
    ).toHaveAttribute('href', '/');
  },
});

export const Dark = meta.story({
  parameters: { theme: 'dark' },
});
