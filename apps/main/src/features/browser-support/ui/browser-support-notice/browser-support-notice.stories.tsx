import { expect } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { BrowserSupportNotice } from './browser-support-notice';
import { LACKING_BASELINE_CHECKS, lackBaseline } from './lack-baseline-story';

const LACKING_ARGS = {
  probeIds: LACKING_BASELINE_CHECKS.features.map(({ featureId }) => featureId),
  recommendedVersions: LACKING_BASELINE_CHECKS.recommendedVersions,
};

const meta = preview.meta({
  title: 'app/globals/browser-support-notice',
  component: BrowserSupportNotice,
});

export const Primary = meta.story({
  args: LACKING_ARGS,
  beforeEach: lackBaseline,
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('alert')).toBeInTheDocument();
  },
});

export const OpenModal = meta.story({
  args: LACKING_ARGS,
  beforeEach: lackBaseline,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: '詳しくはこちら' }),
    );

    await expect(
      await canvas.findByRole('dialog', { name: '対応ブラウザについて' }),
    ).toBeInTheDocument();
    await expect(canvas.getByText('推奨バージョン')).toBeInTheDocument();
  },
});

export const Dismiss = meta.story({
  args: LACKING_ARGS,
  beforeEach: lackBaseline,
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole('alert')).toBeInTheDocument();

    await userEvent.click(
      canvas.getByRole('button', { name: 'この通知を閉じる' }),
    );

    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument();
  },
});

export const SupportedRegardlessOfVersion = meta.story({
  args: {
    probeIds: LACKING_ARGS.probeIds,
    recommendedVersions: {
      chrome: '9999',
      edge: '9999',
      firefox: '9999',
      safari: '9999',
    },
  },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument();
  },
});
