import { expect } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { NewTabMark } from './new-tab-mark';

const meta = preview.meta({
  component: NewTabMark,
});

// 正常系: アイコンだけを描き、新しいタブで開くことはリンクの名前で伝える
export const InLink = meta.story({
  render: () => (
    <a href="https://example.com" rel="noopener noreferrer" target="_blank">
      記事の題
      <NewTabMark />
    </a>
  ),
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: '記事の題 （新しいタブで開く）' }),
    ).toBeInTheDocument();
  },
});
