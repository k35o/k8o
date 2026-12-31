import { expect, waitFor } from 'storybook/test';

import type { HeadingTree } from '@/features/blog/interface/queries';

import preview from '../../../../../../.storybook/preview';
import { WritingModeProvider } from '../writing-mode/writing-mode-context';
import { TableOfContentsSideRail } from './side-rail';

const longHeadingTree: HeadingTree = {
  depth: 0,
  children: [
    { depth: 1, text: 'はじめに', children: [] },
    ...['CSS', 'JavaScript'].map((section) => ({
      depth: 1 as const,
      text: section,
      children: Array.from({ length: 30 }, (_, index) => ({
        depth: 2 as const,
        text: `${section}の機能${(index + 1).toString()}`,
        children: [],
      })),
    })),
    { depth: 1, text: 'おわりに', children: [] },
  ],
};

const meta = preview.meta({
  title: 'app/blog/blog-layout/table-of-contents-side-rail',
  component: TableOfContentsSideRail,
  decorators: [
    (Story) => (
      <WritingModeProvider>
        <div style={{ width: '16rem' }}>
          <Story />
        </div>
      </WritingModeProvider>
    ),
  ],
});

export const Primary = meta.story({
  args: {
    headingTree: {
      depth: 0,
      children: [
        {
          depth: 1,
          text: 'タイトル1',
          children: [
            {
              depth: 2,
              text: 'タイトル1-1',
              children: [],
            },
            {
              depth: 2,
              text: 'タイトル1-2',
              children: [
                {
                  depth: 3,
                  text: 'タイトル1-2-1',
                },
                {
                  depth: 3,
                  text: 'タイトル1-2-2',
                },
              ],
            },
            {
              depth: 2,
              text: 'タイトル1-3',
              children: [],
            },
          ],
        },
        {
          depth: 1,
          text: 'タイトル2',
          children: [],
        },
        {
          depth: 1,
          text: 'タイトル3',
          children: [
            {
              depth: 2,
              text: 'タイトル3-1',
              children: [],
            },
          ],
        },
      ],
    },
  },
});

// 見出しが多い記事では大きな節だけを並べ、節のボタンを押すと中を開く
export const LongCollapsed = meta.story({
  args: { headingTree: longHeadingTree },
  play: async ({ canvas, userEvent }) => {
    const item = canvas.getByText('CSSの機能1');
    await expect(item).not.toBeVisible();

    await userEvent.click(
      canvas.getByRole('button', { name: 'CSSの中の見出し' }),
    );
    await expect(item).toBeVisible();
    await expect(canvas.getByText('JavaScriptの機能1')).not.toBeVisible();
  },
});

// 読んでいる節は開いておき、手で閉じたら節の行を現在地にする
export const LongReading = meta.story({
  args: { headingTree: longHeadingTree },
  decorators: [
    (Story) => (
      <>
        <h4 id="CSSの機能2">本文の見出し</h4>
        <Story />
      </>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    const current = await canvas.findByRole('link', { name: 'CSSの機能2' });
    // 現在地は次の描画フレームで決まる
    await waitFor(async () => {
      await expect(current).toHaveAttribute('aria-current', 'location');
    });

    await userEvent.click(
      canvas.getByRole('button', { name: 'CSSの中の見出し' }),
    );
    await expect(current).not.toBeVisible();
    await waitFor(async () => {
      await expect(canvas.getByRole('link', { name: 'CSS' })).toHaveAttribute(
        'aria-current',
        'location',
      );
    });
  },
});

// 節の名前は節の頭へのリンクで、押すとその節の中も開く
export const LongJumpsToSection = meta.story({
  args: { headingTree: longHeadingTree },
  parameters: { vrt: { skip: true } },
  decorators: [
    (Story) => (
      <>
        <h3 id="JavaScript">本文の節</h3>
        <Story />
      </>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    const section = canvas.getByRole('link', { name: 'JavaScript' });
    // vitest のブラウザの殻は <base target="_parent"> を置き、リンクが親の枠を移して試験が切れる
    section.setAttribute('target', '_self');
    await userEvent.click(section);
    await expect(decodeURIComponent(location.hash)).toBe('#JavaScript');
    await waitFor(async () => {
      await expect(canvas.getByText('JavaScriptの機能1')).toBeVisible();
    });
  },
});
