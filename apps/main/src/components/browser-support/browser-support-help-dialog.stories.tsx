import { expect, waitFor } from 'storybook/test';

import preview from '../../../.storybook/preview';
import { BrowserSupportHelpDialog } from './browser-support-help-dialog';

const meta = preview.meta({
  component: BrowserSupportHelpDialog,
});

export const Open = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'ステータスについて' }),
    );
    await waitFor(async () => {
      await expect(
        canvas.getByRole('dialog', { name: 'ステータスについて' }),
      ).toBeVisible();
    });
    await expect(canvas.getByText('Widely available')).toBeVisible();
    await expect(canvas.getByText('Newly available')).toBeVisible();
    await expect(
      canvas.getByText('Limited availability（先取り）'),
    ).toBeVisible();
  },
});
