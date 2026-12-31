import { HttpResponse, http } from 'msw/http';
import { expect, waitFor } from 'storybook/test';

import preview from '../../../../../../.storybook/preview';
import { ArticleEnd } from './article-end';

const FEEDBACK_URL = 'https://api.k8o.me/public/blogs/:slug/feedback';

const meta = preview.meta({
  component: ArticleEnd,
  args: { slug: 'media-pseudos' },
  // 送るとクラゲが動き、撮影の時機で写り方が変わる
  parameters: { vrt: { skip: true } },
  beforeEach: ({ msw }) => {
    msw.use(
      http.post(FEEDBACK_URL, () => new HttpResponse(null, { status: 204 })),
    );
  },
});

const isHappy = (canvasElement: HTMLElement): boolean =>
  canvasElement.querySelector('[data-happy="true"]') !== null;

export const Primary = meta.story({
  parameters: { vrt: { skip: false } },
});

// 「役に立った」を送ると、クラゲが喜ぶ
export const CheersWhenHelpful = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(isHappy(canvasElement)).toBe(false);

    await userEvent.click(canvas.getByRole('button', { name: '役に立った' }));

    await waitFor(async () => {
      await expect(isHappy(canvasElement)).toBe(true);
    });
  },
});

export const StaysCalmWhenNotHelpful = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'いまひとつ' }));

    await expect(
      await canvas.findByText('ありがとうございます！'),
    ).toBeInTheDocument();
    await expect(isHappy(canvasElement)).toBe(false);
  },
});
