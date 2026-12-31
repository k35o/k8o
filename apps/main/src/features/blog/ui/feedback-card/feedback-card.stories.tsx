import { expect, fn, waitFor } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { FeedbackCard } from './feedback-card';

import styles from './feedback-card.stories.module.css';

const meta = preview.meta({
  title: 'app/globals/feedback-card',
  component: FeedbackCard,
  decorators: [
    (Story) => (
      <div className={styles.canvas}>
        <Story />
      </div>
    ),
  ],
});

export const Primary = meta.story({
  args: {
    title: 'この記事は役に立ちましたか？',
    onSubmit: fn(() => Promise.resolve(true)),
  },
});

export const Vote = meta.story({
  args: {
    title: 'この記事は役に立ちましたか？',
    onSubmit: fn(() => Promise.resolve(true)),
  },
  play: async ({ canvas, userEvent, args }) => {
    const goodButton = canvas.getByRole('button', { name: '役に立った' });
    await userEvent.click(goodButton);

    await expect(args.onSubmit).toHaveBeenCalledWith(1, '');
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'ありがとうございます！',
    );
    await expect(goodButton).toHaveAttribute('aria-pressed', 'true');
    await expect(
      canvas.getByRole('textbox', { name: 'よければ理由を教えてください' }),
    ).toBeInTheDocument();
  },
});

export const VoteOnlyOnce = meta.story({
  args: {
    title: 'この記事は役に立ちましたか？',
    onSubmit: fn(() => Promise.resolve(true)),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: '役に立った' }));
    await userEvent.click(canvas.getByRole('button', { name: 'いまひとつ' }));

    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    await expect(
      canvas.getByRole('button', { name: 'いまひとつ' }),
    ).toHaveAttribute('aria-pressed', 'false');
  },
});

export const SendComment = meta.story({
  args: {
    title: 'この記事は役に立ちましたか？',
    onSubmit: fn(() => Promise.resolve(true)),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'いまひとつ' }));
    await userEvent.type(
      await canvas.findByRole('textbox'),
      '例のコードが動きませんでした',
    );
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));

    await expect(args.onSubmit).toHaveBeenLastCalledWith(
      null,
      '例のコードが動きませんでした',
    );
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'コメントもありがとうございます！',
    );
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
  },
});

let finishSending = (_ok: boolean): void => undefined;

export const SendingKeepsFocus = meta.story({
  parameters: { vrt: { skip: true } },
  args: {
    title: 'この記事は役に立ちましたか？',
    onSubmit: fn((feedback) => {
      if (feedback !== null) {
        return Promise.resolve(true);
      }
      const { promise, resolve } = Promise.withResolvers<boolean>();
      finishSending = resolve;
      return promise;
    }),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'いまひとつ' }));
    const textbox = await canvas.findByRole('textbox');
    await userEvent.type(textbox, '例のコードが動きませんでした');
    const submit = canvas.getByRole('button', { name: '送信' });
    await userEvent.click(submit);
    await waitFor(async () => {
      await expect(submit).toHaveAttribute('aria-busy', 'true');
    });
    await userEvent.click(submit);

    await expect(submit).toHaveFocus();
    await expect(textbox).toHaveAttribute('readonly');
    // 票とコメントの2回だけ
    await expect(args.onSubmit).toHaveBeenCalledTimes(2);

    finishSending(false);

    // 送れなかったコメントは残し、もう一度送れるようにする
    await waitFor(async () => {
      await expect(textbox).not.toHaveAttribute('readonly');
    });
    await expect(textbox).toHaveValue('例のコードが動きませんでした');
  },
});

export const VoteFailureKeepsChoices = meta.story({
  args: {
    title: 'この記事は役に立ちましたか？',
    onSubmit: fn(() => Promise.resolve(false)),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: '役に立った' }));

    await expect(args.onSubmit).toHaveBeenCalled();
    // 送れなかったときは問いとボタンを残し、押し直せるようにする
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'この記事は役に立ちましたか？',
    );
    await expect(
      canvas.getByRole('button', { name: '役に立った' }),
    ).toHaveAttribute('aria-disabled', 'false');
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
  },
});
