import { expect, waitFor } from 'storybook/test';

import { WaterDriver } from '@/components/site/water/water-driver';

import preview from '../../../../../.storybook/preview';
import { Background } from './background';

const meta = preview.meta({
  title: 'app/globals/global-layout/background',
  component: Background,
});

export const Primary = meta.story();

// スクロールすると足がなびき、止めると静まる
export const SwaysOnScroll = meta.story({
  parameters: { vrt: { skip: true } },
  render: () => (
    <div style={{ height: '300vh' }}>
      <Background />
      <WaterDriver />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const leg = canvasElement.querySelector('svg path:not([data-depth])');
    const shape = (): string | null => leg?.getAttribute('d') ?? null;
    const rest = shape();

    window.scrollTo(0, 600);

    await waitFor(async () => {
      await expect(shape()).not.toBe(rest);
    });
    let previous: string | null = null;
    await waitFor(
      async () => {
        const current = shape();
        const isStill = current === previous;
        previous = current;
        await expect(isStill).toBe(true);
      },
      { timeout: 8000, interval: 200 },
    );
    window.scrollTo(0, 0);
  },
});
