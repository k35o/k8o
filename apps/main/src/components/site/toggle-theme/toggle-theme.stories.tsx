import { expect, waitFor, within } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { ToggleTheme } from './toggle-theme';

const isSpreading = (): boolean =>
  document
    .getAnimations()
    .some(
      ({ effect }) =>
        effect instanceof KeyframeEffect &&
        effect.pseudoElement === '::view-transition-new(root)',
    );

const meta = preview.meta({
  title: 'app/globals/toggle-theme',
  component: ToggleTheme,
  // 広がっている途中を撮らず、次の Story にも残さない
  afterEach: async () => {
    await waitFor(
      async () => {
        await expect(isSpreading()).toBe(false);
      },
      { timeout: 3000 },
    );
  },
});

export const Primary = meta.story();

export const ClickToggle = meta.story({
  parameters: { theme: 'light' },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);

    const toggleButton = canvas.getByRole('button', {
      name: 'テーマを切り替える',
    });
    await expect(document.documentElement).toHaveAttribute(
      'data-color-scheme',
      'light',
    );
    await userEvent.click(toggleButton);

    await waitFor(async () => {
      await expect(document.documentElement).toHaveAttribute(
        'data-color-scheme',
        'dark',
      );
    });
  },
});

// OS と同じ配色へ戻すと、保存した選択を消して、OS の配色に従う状態へ戻る
export const FollowsSystemAgain = meta.story({
  parameters: { theme: 'system', vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const toggleButton = canvas.getByRole('button', {
      name: 'テーマを切り替える',
    });
    await expect(document.documentElement).not.toHaveAttribute(
      'data-color-scheme',
    );

    await userEvent.click(toggleButton);
    await waitFor(async () => {
      await expect(document.documentElement).toHaveAttribute(
        'data-color-scheme',
      );
    });

    await userEvent.click(toggleButton);
    await waitFor(async () => {
      await expect(document.documentElement).not.toHaveAttribute(
        'data-color-scheme',
      );
    });
  },
});

// 押したボタンから、新しい配色が広がる
export const SpreadsFromButton = meta.story({
  parameters: { theme: 'light', vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'テーマを切り替える' }),
    );

    await waitFor(async () => {
      await expect(isSpreading()).toBe(true);
    });
    await expect(document.documentElement).toHaveAttribute(
      'data-color-scheme',
      'dark',
    );
  },
});
