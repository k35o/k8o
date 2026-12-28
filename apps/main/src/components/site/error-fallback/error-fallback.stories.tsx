import { expect, fn } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { ErrorFallback } from './error-fallback';

const meta = preview.meta({
  title: 'app/globals/error-fallback',
  component: ErrorFallback,
  args: {
    reset: fn(),
  },
});

export const Primary = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { level: 2, name: '問題が発生しました' }),
    ).toBeInTheDocument();
    await expect(document.title).toBe('問題が発生しました | k8o');
    await expect(
      canvas.getByRole('link', { name: 'トップへ戻る' }),
    ).toHaveAttribute('href', '/');
  },
});

export const Retry = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '再試行' }));

    await expect(args.reset).toHaveBeenCalledOnce();
  },
});
