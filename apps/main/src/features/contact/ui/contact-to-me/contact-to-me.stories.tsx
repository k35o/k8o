import { HttpResponse, http } from 'msw/http';
import { expect, fn, screen, waitFor } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { preparedContactForm } from './contact-fields';
import { ContactToMe } from './contact-to-me';

const INQUIRIES_URL = 'https://api.k8o.me/public/inquiries';
const MESSAGE = 'ページの表示が崩れています';
const FAILED_MESSAGE =
  'お問い合わせの送信に失敗しました。しばらくしてから再度お試しください。';

const receivedInquiry = fn();

// 送信への応答を、Story が決めた時機で返す
let respond = (): void => undefined;

const meta = preview.meta({
  title: 'app/globals/contact-to-me',
  component: ContactToMe,
  args: { prepared: preparedContactForm },
  // ダイアログを閉じると開いたボタンへフォーカスが戻り、枠と Tooltip が時機で出たり出なかったりする。
  // VRT の撮影をそろえるため、最後にフォーカスを外す
  afterEach: () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  },
});

export const Primary = meta.story();

export const Open = meta.story({
  play: ({ canvas }) => {
    const button = canvas.getByRole('button', {
      name: 'お問い合わせ',
    });
    button.click();
  },
});

export const Submit = meta.story({
  // トーストは数秒で自動で閉じるので、撮影の時機で写り方が変わらないよう外す
  parameters: { vrt: { remove: '[data-toast-id]' } },
  beforeEach: ({ msw }) => {
    msw.use(
      http.post(INQUIRIES_URL, async ({ request }) => {
        receivedInquiry(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'お問い合わせ' }));
    await userEvent.type(
      await canvas.findByRole('textbox', {
        name: '不具合やご要望をご記入ください',
      }),
      MESSAGE,
    );
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));

    await expect(
      await screen.findByText('お問い合わせの送信に成功しました'),
    ).toBeInTheDocument();
    await expect(receivedInquiry).toHaveBeenCalledWith({ message: MESSAGE });
    await waitFor(async () => {
      await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
    });
  },
});

export const EmptyMessage = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(
      http.post(INQUIRIES_URL, async ({ request }) => {
        receivedInquiry(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'お問い合わせ' }));
    const textbox = await canvas.findByRole('textbox', {
      name: '不具合やご要望をご記入ください',
    });
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));

    await waitFor(async () => {
      await expect(textbox).toBeInvalid();
    });
    await expect(textbox).toHaveAccessibleDescription(
      'お問い合わせの内容を入力してください',
    );
    await expect(textbox).toHaveFocus();
    await expect(receivedInquiry).not.toHaveBeenCalled();
  },
});

export const CannotExceedMaxLength = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'お問い合わせ' }));
    const textbox = await canvas.findByRole('textbox', {
      name: '不具合やご要望をご記入ください',
    });
    await userEvent.click(textbox);
    await userEvent.paste('あ'.repeat(256));

    await expect(textbox).toHaveValue('あ'.repeat(255));
    await expect(textbox).toBeValid();
  },
});

export const SubmitFailureKeepsMessage = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(
      http.post(INQUIRIES_URL, () =>
        HttpResponse.json(
          { ok: false, error: 'internal_error' },
          { status: 500 },
        ),
      ),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'お問い合わせ' }));
    await userEvent.type(
      await canvas.findByRole('textbox', {
        name: '不具合やご要望をご記入ください',
      }),
      MESSAGE,
    );
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));

    await expect(await canvas.findByText(FAILED_MESSAGE)).toBeInTheDocument();
    // 送れなかった本文は消さず、そのまま再送できるようにする
    await expect(
      canvas.getByRole('textbox', { name: '不具合やご要望をご記入ください' }),
    ).toHaveValue(MESSAGE);
  },
});

export const NetworkErrorKeepsMessage = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(http.post(INQUIRIES_URL, () => HttpResponse.error()));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'お問い合わせ' }));
    await userEvent.type(
      await canvas.findByRole('textbox', {
        name: '不具合やご要望をご記入ください',
      }),
      MESSAGE,
    );
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));

    await expect(await canvas.findByText(FAILED_MESSAGE)).toBeInTheDocument();
    await expect(
      canvas.getByRole('textbox', { name: '不具合やご要望をご記入ください' }),
    ).toHaveValue(MESSAGE);
  },
});

export const SendingKeepsFocus = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: ({ msw }) => {
    const { promise, resolve } = Promise.withResolvers<null>();
    respond = () => {
      resolve(null);
    };
    msw.use(
      http.post(INQUIRIES_URL, async () => {
        receivedInquiry();
        await promise;
        return new HttpResponse(null, { status: 500 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'お問い合わせ' }));
    await userEvent.type(
      await canvas.findByRole('textbox', {
        name: '不具合やご要望をご記入ください',
      }),
      MESSAGE,
    );
    const submit = canvas.getByRole('button', { name: '送信' });
    await userEvent.click(submit);
    await waitFor(async () => {
      await expect(submit).toHaveAttribute('aria-busy', 'true');
    });
    await userEvent.click(submit);

    await expect(submit).toHaveFocus();

    respond();

    await expect(await canvas.findByText(FAILED_MESSAGE)).toBeInTheDocument();
    await expect(receivedInquiry).toHaveBeenCalledOnce();
  },
});

// 送っているあいだに閉じても、失敗はトーストで知らせ、開き直すと打った本文が残っている
export const FailureAfterClose = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: ({ msw }) => {
    const { promise, resolve } = Promise.withResolvers<null>();
    respond = () => {
      resolve(null);
    };
    msw.use(
      http.post(INQUIRIES_URL, async () => {
        await promise;
        return new HttpResponse(null, { status: 500 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const open = canvas.getByRole('button', { name: 'お問い合わせ' });
    await userEvent.click(open);
    await userEvent.type(
      await canvas.findByRole('textbox', {
        name: '不具合やご要望をご記入ください',
      }),
      MESSAGE,
    );
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));
    await userEvent.click(canvas.getByRole('button', { name: '閉じる' }));
    await waitFor(async () => {
      await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument();
    });

    respond();

    await waitFor(async () => {
      await expect(document.querySelector('[data-toast-id]')).toHaveTextContent(
        FAILED_MESSAGE,
      );
    });

    await userEvent.click(open);
    await expect(
      await canvas.findByRole('textbox', {
        name: '不具合やご要望をご記入ください',
      }),
    ).toHaveValue(MESSAGE);
  },
});

// 送り終えた画面は Submit と同じで、押したボタンに戻るフォーカスの Tooltip が出るかどうかは時機で変わるので撮らない
export const RetryAfterFailure = meta.story({
  parameters: { vrt: { skip: true } },
  beforeEach: ({ msw }) => {
    let failed = false;
    msw.use(
      http.post(INQUIRIES_URL, async ({ request }) => {
        if (!failed) {
          failed = true;
          return HttpResponse.json(
            { ok: false, error: 'internal_error' },
            { status: 500 },
          );
        }
        receivedInquiry(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'お問い合わせ' }));
    const textbox = await canvas.findByRole('textbox', {
      name: '不具合やご要望をご記入ください',
    });
    await userEvent.type(textbox, MESSAGE);
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));
    await expect(await canvas.findByText(FAILED_MESSAGE)).toBeInTheDocument();
    await waitFor(async () => {
      await expect(textbox).toHaveFocus();
    });

    // 本文を直さずに、そのまま送り直せる
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));

    await expect(
      await screen.findByText('お問い合わせの送信に成功しました'),
    ).toBeInTheDocument();
    await expect(receivedInquiry).toHaveBeenCalledWith({ message: MESSAGE });
  },
});
