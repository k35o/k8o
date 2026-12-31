import { expect } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { RssFeedLink } from './rss-feed-link';

const meta = preview.meta({
  component: RssFeedLink,
});

export const Primary = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'RSSフィード 新しいタブで開きます' }),
    ).toHaveAttribute('href', '/blog/feed');
  },
});
