import { HttpResponse, http } from 'msw/http';
import { expect, screen } from 'storybook/test';

import { REVIEW_API_PATH } from '@/features/blog-review/interface/review';

import preview from '../../../../.storybook/preview';
import { BlogReview } from './blog-review';

const SENTENCE = 'レビュワーは本文の文を選んでコメントを残すための道具です。';

const meta = preview.meta({
  component: BlogReview,
  args: {
    slug: 'sample',
    children: (
      <>
        <h2>はじめに</h2>
        <p>{SENTENCE}</p>
      </>
    ),
  },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(`${REVIEW_API_PATH}/:slug`, () =>
        HttpResponse.json({ threads: [] }),
      ),
    );
  },
});

const copyFrom = (element: Element): { copied: string; canceled: boolean } => {
  const clipboardData = new DataTransfer();
  const canceled = !element.dispatchEvent(
    new ClipboardEvent('copy', {
      bubbles: true,
      cancelable: true,
      clipboardData,
    }),
  );
  return { copied: clipboardData.getData('text/plain'), canceled };
};

// 正常系: 読み込み終えると、レビューを始めるボタンを出す
export const Idle = meta.story({
  play: async () => {
    await expect(
      await screen.findByRole('button', { name: 'レビュー' }),
    ).toBeVisible();
  },
});

// 正常系: 文を選ぶと下書きの入力欄へフォーカスを移し、入力欄で何も選ばずにコピーすると選んだ文を渡す
export const CopySelectedText = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: canvas.getByText(SENTENCE), offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);

    const input = await screen.findByRole('textbox', { name: 'コメント' });
    await expect(input).toHaveFocus();
    await expect(copyFrom(input)).toEqual({
      copied: 'レビュワー',
      canceled: true,
    });
  },
});

// 正常系: 入力欄で文字を選んでいれば、その文字のコピーはブラウザに任せる
export const CopyInputSelection = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: canvas.getByText(SENTENCE), offset: 0 },
      { offset: 5 },
      { keys: '[/MouseLeft]' },
    ]);
    const input = await screen.findByRole('textbox', { name: 'コメント' });
    await userEvent.keyboard('言い換えたい');
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: input, offset: 0 },
      { offset: 3 },
      { keys: '[/MouseLeft]' },
    ]);

    await expect(copyFrom(input)).toEqual({ copied: '', canceled: false });
  },
});

// 正常系: 文を選ばずに部品を押して開いた下書きでは、コピーはブラウザに任せる
export const CopyInBlockDraft = meta.story({
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'レビュー' }),
    );
    await userEvent.click(canvas.getByRole('heading', { name: 'はじめに' }));

    const input = await screen.findByRole('textbox', { name: 'コメント' });
    await expect(input).toHaveFocus();
    await expect(copyFrom(input)).toEqual({ copied: '', canceled: false });
  },
});
