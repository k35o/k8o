import type { Spec } from '@json-render/core';
import { expect, userEvent, within } from 'storybook/test';

import type { UISpec } from '@/features/generation/interface/json-render-catalog';

import preview from '../../../../.storybook/preview';
import { SpecPreview } from './spec-preview';

// @k8ordo/ui catalog の代表的な部品で組んだサンプル spec（型付きで typo を防ぐ）。
const SAMPLE_SPEC = {
  root: 'page',
  elements: {
    page: {
      type: 'Stack',
      props: { direction: 'column', gap: 'lg' },
      children: ['title', 'card'],
    },
    title: { type: 'Heading', props: { level: 'h2', label: 'お問い合わせ' } },
    card: {
      type: 'Card',
      props: { variant: 'shadow' },
      children: ['form'],
    },
    form: {
      type: 'Stack',
      props: { direction: 'column', gap: 'md', padding: 'lg' },
      children: ['name', 'submit'],
    },
    name: {
      type: 'TextField',
      props: { name: 'name', label: 'お名前' },
    },
    submit: {
      type: 'Button',
      props: { label: '送信する', color: 'primary', variant: 'solid' },
    },
  },
} satisfies UISpec;

const meta = preview.meta({
  component: SpecPreview,
});

export const Default = meta.story({
  args: {
    spec: SAMPLE_SPEC,
    loading: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('heading', { name: 'お問い合わせ' }),
    ).toBeInTheDocument();
    await expect(canvas.getByLabelText(/お名前/u)).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: '送信する' }),
    ).toBeInTheDocument();
  },
});

export const Loading = meta.story({
  args: {
    spec: null,
    loading: true,
  },
});

const LINKS_AND_FORMS_SPEC = {
  root: 'page',
  elements: {
    page: {
      type: 'Stack',
      props: { direction: 'column', gap: 'md' },
      children: ['more', 'form'],
    },
    more: {
      type: 'Anchor',
      props: { label: '詳しく見る', href: 'https://example.com/?d=1' },
    },
    form: {
      type: 'Form',
      props: {},
      children: ['keyword'],
    },
    keyword: {
      type: 'TextField',
      props: { name: 'keyword', label: 'キーワード' },
    },
  },
} satisfies UISpec;

// 公開ページを含むどの面でも、生成 UI のリンクとフォームでは移動しない
export const LinksAndForms = meta.story({
  args: {
    spec: LINKS_AND_FORMS_SPEC,
    loading: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const document = canvasElement.ownerDocument;
    const before = document.location.href;
    const prevented: string[] = [];
    const record = (event: Event): void => {
      if (event.defaultPrevented) {
        prevented.push(event.type);
      }
    };
    for (const type of ['click', 'auxclick', 'submit']) {
      document.addEventListener(type, record);
    }
    try {
      const link = canvas.getByRole('link', {
        name: '詳しく見る 新しいタブで開きます',
      });
      await userEvent.click(link);
      // ブラウザで描いたあとは inert を外すので、リンクにフォーカスが移る
      await expect(link).toHaveFocus();
      // 中クリックは、新しいタブで開く既定の動きを止める
      await userEvent.pointer({ keys: '[MouseMiddle]', target: link });
      // 1行の入力欄で Enter を押すと、送るボタンが無くてもフォームが送られる
      await userEvent.type(canvas.getByLabelText('キーワード'), 'UI{Enter}');
    } finally {
      for (const type of ['click', 'auxclick', 'submit']) {
        document.removeEventListener(type, record);
      }
    }
    await expect(prevented).toStrictEqual(['click', 'auxclick', 'submit']);
    await expect(document.location.href).toBe(before);
  },
});

// @k8ordo/ui を上げる前に保存した spec には、今の catalog のスキーマを通らない要素が残る
const OUTDATED_SPEC: Spec = {
  root: 'page',
  elements: {
    page: {
      type: 'Stack',
      props: { direction: 'column', gap: 'md' },
      children: ['title', 'unlabeled', 'removed', 'mistoned'],
    },
    title: { type: 'Heading', props: { level: 'h2', label: 'お問い合わせ' } },
    unlabeled: {
      type: 'TextField',
      props: { name: 'name', placeholder: 'お名前' },
    },
    removed: {
      type: 'FormControl',
      props: { label: 'メールアドレス', name: 'email' },
    },
    mistoned: { type: 'Badge', props: { label: '受付中', tone: 'danger' } },
  },
};

export const SkipsElementsOffCatalog = meta.story({
  args: {
    spec: OUTDATED_SPEC,
    loading: false,
  },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { name: 'お問い合わせ' }),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
    await expect(canvas.queryByText('受付中')).not.toBeInTheDocument();
  },
});

const PRESS_SPEC: Spec = {
  root: 'page',
  state: { saved: false },
  elements: {
    page: {
      type: 'Stack',
      props: { direction: 'column', gap: 'md' },
      children: ['save', 'done'],
    },
    save: {
      type: 'Button',
      props: { label: '保存' },
      on: {
        press: {
          action: 'setState',
          params: { statePath: '/saved', value: true },
        },
      },
    },
    done: {
      type: 'Badge',
      props: { label: '保存しました', tone: 'success' },
      visible: { $state: '/saved' },
    },
  },
};

// 部品の press に結んだ json-render の組み込みの操作は、プレビューの中で動く
export const PressRunsBuiltInAction = meta.story({
  args: {
    spec: PRESS_SPEC,
    loading: false,
  },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent: user }) => {
    await expect(canvas.queryByText('保存しました')).not.toBeInTheDocument();

    await user.click(canvas.getByRole('button', { name: '保存' }));

    await expect(await canvas.findByText('保存しました')).toBeInTheDocument();
  },
});

const BOUND_SPEC: Spec = {
  root: 'page',
  state: { form: { name: '' } },
  elements: {
    page: {
      type: 'Stack',
      props: { direction: 'column', gap: 'md' },
      children: ['name', 'echo'],
    },
    name: {
      type: 'TextField',
      props: {
        name: 'name',
        label: 'お名前',
        defaultValue: { $bindState: '/form/name' },
      },
    },
    echo: {
      type: 'Badge',
      props: { label: { $state: '/form/name' } },
    },
  },
};

// $bindState で結んだ入力欄の値は state に入り、同じ state を読む要素に出る
export const BindsFieldToState = meta.story({
  args: {
    spec: BOUND_SPEC,
    loading: false,
  },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas, userEvent: user }) => {
    const field = canvas.getByRole('textbox', { name: 'お名前' });

    await user.type(field, 'k8o');

    await expect(field).toHaveValue('k8o');
    await expect(await canvas.findByText('k8o')).toBeInTheDocument();
  },
});
