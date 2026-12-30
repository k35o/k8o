import { expect, within } from 'storybook/test';

import preview from '../../../../.storybook/preview';
import { BlogCoverView } from '../blog-cover/blog-cover-view';
import { BlogCard } from './blog-card';

const meta = preview.meta({
  title: 'app/blog/blog-card',
  component: BlogCard,
});

export const Primary = meta.story({
  args: {
    slug: 'tanstack-router-introduction',
    tags: ['React', 'TypeScript', 'TanStackRouter'],
    title: 'Reactの新しいルーティングライブラリ、TanStackRouterを学ぶ',
    description:
      'Reactのルーティングには主にNextjs等のフレームワークやReact Routeが利用されます。この記事では新たなルーティング手法の選択肢としてTanStack Routerを紹介します。TanStack Routerでは最初に挙げた選択肢の使い心地を踏襲しつつ、ルーティングやサーチパラメータの型安全性や他にない便利な機能を提供します。',
    publishedOn: '2023年5月1日',
  },
});

export const WithCover = meta.story({
  args: {
    ...Primary.input.args,
    title: 'user-selectでコピーしたい文字だけを選択させる',
    tags: ['CSS', 'Baseline'],
    description:
      'user-selectは、文字を選択できるかどうかを決めるCSSのプロパティです。',
    cover: (
      <BlogCoverView
        cover={{
          kind: 'code',
          lines: ['time,', 'button {', '  user-select: none;', '}'].map(
            (content) => [{ content, light: '#383a42', dark: '#a9b2c3' }],
          ),
        }}
      />
    ),
  },
  play: async ({ canvas }) => {
    // 説明は画面に出さないが、読み上げには残す
    await expect(canvas.getByText(/文字を選択できるか/u)).toHaveStyle({
      position: 'absolute',
    });
  },
});

export const DisplaysTitle = meta.story({
  args: {
    slug: 'test-slug',
    tags: ['React'],
    title: 'テスト記事のタイトル',
    description: 'テスト説明文',
    publishedOn: '2024年1月15日',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole('heading', { name: 'テスト記事のタイトル' }),
    ).toBeInTheDocument();
  },
});

export const DisplaysTags = meta.story({
  args: {
    slug: 'test-slug',
    tags: ['React', 'TypeScript', 'Next.js'],
    title: 'テスト記事',
    description: null,
    publishedOn: '2024年1月15日',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('React')).toBeInTheDocument();
    await expect(canvas.getByText('TypeScript')).toBeInTheDocument();
    await expect(canvas.getByText('Next.js')).toBeInTheDocument();
  },
});

export const DisplaysDate = meta.story({
  args: {
    slug: 'test-slug',
    tags: [],
    title: 'テスト記事',
    description: null,
    publishedOn: '2024年1月15日',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('公開: 2024年1月15日')).toBeInTheDocument();
  },
});

export const HasLinkToBlog = meta.story({
  args: {
    slug: 'my-blog-post',
    tags: ['React'],
    title: 'ブログ記事リンクテスト',
    description: null,
    publishedOn: '2024年1月15日',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // 説明やタグ、日付はリンクの名前に入れない
    const link = canvas.getByRole('link', { name: 'ブログ記事リンクテスト' });
    await expect(link).toHaveAttribute('href', '/blog/my-blog-post');
  },
});
