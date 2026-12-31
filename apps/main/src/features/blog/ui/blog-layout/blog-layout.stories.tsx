import { useState } from 'react';
import type { ComponentProps, FC } from 'react';
import { expect, within } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { BlogLayoutContent } from './blog-layout-content';
import { WritingModeProvider } from './writing-mode/writing-mode-context';

const blog = {
  id: 1,
  slug: 'tanstack-router-introduction',
  tags: [
    {
      id: 1,
      name: 'React',
    },
    {
      id: 2,
      name: 'TypeScript',
    },
    {
      id: 3,
      name: 'TanStack Router',
    },
  ],
  title: 'Reactの新しいルーティングライブラリ、TanStackRouterを学ぶ',
  slidesHref: '/talks/my-talk',
  description:
    'Reactのルーティングには主にNextjs等のフレームワークやReact Routeが利用されます。この記事では新たなルーティング手法の選択肢としてTanStack Routerを紹介します。TanStack Routerでは最初に挙げた選択肢の使い心地を踏襲しつつ、ルーティングやサーチパラメータの型安全性や他にない便利な機能を提供します。',
  createdAt: '2023-05-01T00:00:00.000Z',
  updatedAt: '2023-07-13T00:00:00.000Z',
};

const headingTree = {
  depth: 0 as const,
  children: [
    {
      depth: 1 as const,
      text: '目次',
      children: [
        {
          depth: 2 as const,
          text: 'はじめに',
          children: [],
        },
        {
          depth: 2 as const,
          text: 'TanStack Routerとは',
          children: [],
        },
        {
          depth: 2 as const,
          text: 'TanStack Routerの特徴',
          children: [],
        },
      ],
    },
  ],
};

const recommendedBlogs = [
  {
    id: 11,
    slug: 'atomics-pause',
    title: 'Atomicsで共有メモリ上のデータを安全に取り扱う',
    description: null,
    createdAt: '2025-04-13T02:50:57.000Z',
  },
  {
    id: 9,
    slug: 'screen-wake-lock',
    title: '画面のスリープを防ぐScreen Wake Lock API',
    description: null,
    createdAt: '2025-04-04T13:43:04.139Z',
  },
  {
    id: 10,
    slug: 'async-clipboard',
    title: '任意のデータをコピー&ペーストするClipboard API',
    description: null,
    createdAt: '2025-04-06T10:02:57.807Z',
  },
];

const nextBlog = {
  ...blog,
  id: 2,
  slug: 'next-blog',
  title: '次の記事',
};

// k8ordo の router は、別の記事へ移ると同じ形の木を次の記事の props で当てる。それをボタンで写す
const MoveToNextBlog: FC<ComponentProps<typeof BlogLayoutContent>> = (
  props,
) => {
  const [current, setCurrent] = useState(props.blog);

  return (
    <>
      <button
        onClick={() => {
          setCurrent(nextBlog);
        }}
        type="button"
      >
        次の記事へ移る
      </button>
      <BlogLayoutContent {...props} blog={current} slug={current.slug} />
    </>
  );
};

const meta = preview.meta({
  title: 'app/blog/blog-layout',
  component: BlogLayoutContent,
  decorators: [
    (Story) => (
      <WritingModeProvider>
        <Story />
      </WritingModeProvider>
    ),
  ],
});

export const Primary = meta.story({
  args: {
    blog,
    children: 'This is a blog layout',
    headingTree,
    recommendedBlogs,
    slug: 'tanstack-router-introduction',
    readingTime: 5,
  },
});

// 正常系: タグはタグのページへのリンクで、Tab はタグ 1 つに 1 回だけ止まる
export const TagLinks = Primary.extend({
  play: async ({ canvas, userEvent }) => {
    const react = canvas.getByRole('link', { name: 'React' });
    await expect(react).toHaveAttribute('href', '/tags/1');

    react.focus();
    await userEvent.tab();
    await expect(
      canvas.getByRole('link', { name: 'TypeScript' }),
    ).toHaveFocus();
  },
});

export const ResetFeedbackDraftOnNavigation = Primary.extend({
  render: (args) => <MoveToNextBlog {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '役に立った' }));
    await userEvent.type(
      await canvas.findByRole('textbox'),
      '参考になりました',
    );

    await userEvent.click(
      canvas.getByRole('button', { name: '次の記事へ移る' }),
    );

    await expect(
      await canvas.findByRole('heading', { name: nextBlog.title }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: '役に立った' }),
    ).toHaveAttribute('aria-pressed', 'false');
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
  },
});

export const ResetFeedbackSentOnNavigation = Primary.extend({
  render: (args) => <MoveToNextBlog {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '役に立った' }));
    await userEvent.type(
      await canvas.findByRole('textbox'),
      '参考になりました',
    );
    await userEvent.click(canvas.getByRole('button', { name: '送信' }));
    await canvas.findByText('コメントもありがとうございます！');

    await userEvent.click(
      canvas.getByRole('button', { name: '次の記事へ移る' }),
    );

    await expect(
      await canvas.findByRole('heading', { name: nextBlog.title }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('この記事は役に立ちましたか？'),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: '役に立った' }),
    ).toHaveAttribute('aria-disabled', 'false');
  },
});

// スマホの幅では、更新した記事の日付を更新日だけにする
export const ShowsOnlyUpdatedDateOnMobile = Primary.extend({
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvas }) => {
    const article = within(canvas.getByRole('article'));
    await expect(article.getByText(/^公開:/u)).not.toBeVisible();
    await expect(article.getByText(/^更新:/u)).toBeVisible();
  },
});

// 更新していない記事は日付が 1 つなので、狭い幅でも公開日を出す
export const ShowsPublishedDateWhenNotUpdated = Primary.extend({
  args: { blog: { ...blog, updatedAt: blog.createdAt } },
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvas }) => {
    const article = within(canvas.getByRole('article'));
    await expect(article.getByText(/^公開:/u)).toBeVisible();
  },
});

// 幅に余裕があるときは、公開日と更新日を並べて出す
export const ShowsBothDatesWhenWide = Primary.extend({
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    const article = within(canvas.getByRole('article'));
    await expect(article.getByText(/^公開:/u)).toBeVisible();
    await expect(article.getByText(/^更新:/u)).toBeVisible();
  },
});
