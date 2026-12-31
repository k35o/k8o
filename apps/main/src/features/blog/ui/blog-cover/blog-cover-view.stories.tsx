import type { HighlightedToken } from '@repo/code-highlight/tokenize';
import { expect } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { BlogCoverView } from './blog-cover-view';

const text = (content: string): HighlightedToken => ({
  content,
  light: '#383a42',
  dark: '#a9b2c3',
});

const meta = preview.meta({
  component: BlogCoverView,
});

export const Code = meta.story({
  args: {
    cover: {
      kind: 'code',
      lines: [
        [text('dialog::backdrop {')],
        [
          text('  '),
          { content: 'background-color', light: '#383a42', dark: '#56b6c2' },
          text(': '),
          { content: 'transparent', light: '#7a5300', dark: '#e5c07b' },
          text(';'),
        ],
        [text('}')],
      ],
    },
  },
});

// 書ける上限の、6 行・半角 40 字のコード
export const LongestCode = meta.story({
  args: {
    cover: {
      kind: 'code',
      lines: Array.from({ length: 6 }, () => [text('0123456789'.repeat(4))]),
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '16rem' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const pre = canvasElement.querySelector('pre');
    const face = pre?.parentElement;

    await expect(pre?.scrollWidth).toBeLessThanOrEqual(pre?.clientWidth ?? 0);
    await expect(pre?.offsetHeight).toBeLessThanOrEqual(
      face?.clientHeight ?? 0,
    );
  },
});

export const Image = meta.story({
  args: {
    cover: {
      kind: 'image',
      image: {
        src: '/icon.png',
        srcSet: undefined,
        width: 1200,
        height: 480,
      },
    },
  },
});
