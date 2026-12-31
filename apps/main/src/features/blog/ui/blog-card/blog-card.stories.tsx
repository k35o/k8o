import { expect, within } from 'storybook/test';

import { codeCover } from '../../../../../.storybook/blog-cover-story';
import preview from '../../../../../.storybook/preview';
import { BlogCard } from './blog-card';

const meta = preview.meta({
  title: 'app/blog/blog-card',
  component: BlogCard,
});

export const Primary = meta.story({
  args: {
    slug: 'user-select',
    tags: ['CSS', 'Baseline'],
    title: 'user-selectでコピーしたい文字だけを選択させる',
    description:
      'user-selectは、文字を選択できるかどうかを決めるCSSのプロパティです。',
    cover: codeCover('time,', 'button {', '  user-select: none;', '}'),
    publishedOn: '2023年5月1日',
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
    cover: codeCover('.grid {', '  display: grid;', '}'),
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
    cover: codeCover('.grid {', '  display: grid;', '}'),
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
    cover: codeCover('.grid {', '  display: grid;', '}'),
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
    cover: codeCover('.grid {', '  display: grid;', '}'),
    publishedOn: '2024年1月15日',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // 説明やタグ、日付はリンクの名前に入れない
    const link = canvas.getByRole('link', { name: 'ブログ記事リンクテスト' });
    await expect(link).toHaveAttribute('href', '/blog/my-blog-post');
  },
});
