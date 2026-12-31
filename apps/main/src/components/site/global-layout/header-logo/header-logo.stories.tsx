import { expect, waitFor } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { HeaderLogo } from './header-logo';

const meta = preview.meta({
  component: HeaderLogo,
});

export const Primary = meta.story();

const shapeOf = (link: HTMLElement): string =>
  link.querySelector('svg')?.innerHTML ?? '';

// 触れるとひと泳ぎして、元のロゴに戻る
export const SwimsOnHover = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'k8o' });
    const rest = shapeOf(link);

    await userEvent.hover(link);

    await waitFor(async () => {
      await expect(shapeOf(link)).not.toBe(rest);
    });
    await waitFor(
      async () => {
        // 文字列のまま比べると、外れるたびに長い差分を作ってコマが止まる
        await expect(shapeOf(link) === rest).toBe(true);
      },
      { timeout: 5000 },
    );
  },
});
