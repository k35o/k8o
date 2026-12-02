import type { Spec } from '@json-render/core';
import { expect, userEvent, within } from 'storybook/test';

import { firstRenderElements } from '@/features/generation/interface/json-render-catalog';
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

const REPEAT_SPEC: Spec = {
  root: 'page',
  state: {
    items: [{ price: 'A-1200' }, { price: 'A-時価' }],
    filtered: [
      { shown: false, price: 'B-隠す' },
      { shown: true, price: 'B-出す' },
    ],
    done: false,
    groups: [
      {
        name: 'G1',
        show: true,
        rows: [
          { value: 'C-1', show: false },
          { value: 'C-2', show: false },
        ],
      },
      { name: 'G2', show: false, rows: [{ value: 'C-3', show: true }] },
    ],
    indexed: [{ price: 'E-最初' }, { price: 'E-二番目' }],
  },
  elements: {
    page: {
      type: 'Stack',
      props: { direction: 'column' },
      children: ['list', 'filteredList', 'hidden', 'groups', 'indexedList'],
    },
    list: {
      type: 'Stack',
      props: {},
      repeat: { statePath: '/items' },
      children: ['priceBox'],
    },
    priceBox: { type: 'Stack', props: {}, children: ['price'] },
    price: { type: 'Badge', props: { label: { $item: 'price' } } },
    filteredList: {
      type: 'Stack',
      props: {},
      repeat: { statePath: '/filtered' },
      visible: { $item: 'shown' },
      children: ['filteredPrice'],
    },
    filteredPrice: { type: 'Badge', props: { label: { $item: 'price' } } },
    hidden: {
      type: 'Stack',
      props: {},
      visible: { $state: '/done' },
      children: ['secret'],
    },
    secret: { type: 'Badge', props: { label: 'D-隠れ' } },
    groups: {
      type: 'Stack',
      props: {},
      repeat: { statePath: '/groups' },
      children: ['groupName', 'rows'],
    },
    groupName: { type: 'Badge', props: { label: { $item: 'name' } } },
    rows: {
      type: 'Stack',
      props: {},
      repeat: { statePath: { $item: 'rows' } },
      visible: { $item: 'show' },
      children: ['row'],
    },
    row: { type: 'Badge', props: { label: { $item: 'value' } } },
    indexedList: {
      type: 'Stack',
      props: {},
      repeat: { statePath: '/indexed' },
      visible: { $index: true, eq: 1 },
      children: ['indexedPrice'],
    },
    indexedPrice: { type: 'Badge', props: { label: { $item: 'price' } } },
  },
};

const REPEAT_LABELS = [
  'A-1200',
  'A-時価',
  'B-出す',
  'G1',
  'C-1',
  'C-2',
  'G2',
  'E-二番目',
];

// 検証は、最初に描かれる要素を firstRenderElements でたどって値を確かめる。たどり方が json-render の描画と
// ずれると、検証を通った spec の要素が消えるか、描かれない要素で検証が落ちる
export const DrawsWhatValidationWalks = meta.story({
  args: {
    spec: REPEAT_SPEC,
    loading: false,
  },
  parameters: { vrt: { skip: true } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(/^(?:[A-E]-|G\d)/u).map((badge) => badge.textContent),
    ).toStrictEqual(REPEAT_LABELS);
    await expect(
      firstRenderElements(REPEAT_SPEC, 100)
        .elements.filter(({ type }) => type === 'Badge')
        .map(({ props }) => props['label']),
    ).toStrictEqual(REPEAT_LABELS);
  },
});
