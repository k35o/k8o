import { expect } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { BrowserSupportFeatureListSkeleton } from './skeleton';

const meta = preview.meta({ component: BrowserSupportFeatureListSkeleton });

// 一覧に替わったときに下の出典とフッターが画面の中で動かないよう、画面の高さより低くならない
export const FillsViewport = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvasElement }) => {
    const height = canvasElement
      .querySelector('section')
      ?.getBoundingClientRect().height;
    await expect(height).toBeGreaterThanOrEqual(window.innerHeight);
  },
});
