import { expect } from 'storybook/test';

import preview from '../../../../../../.storybook/preview';
import { Recommend } from './recommend';

const meta = preview.meta({
  title: 'app/blog/blog-layout/recommend',
  component: Recommend,
});

export const Primary = meta.story({
  args: {
    blogs: [
      {
        id: 11,
        slug: 'atomics-pause',
        title: 'Atomicsで共有メモリ上のデータを安全に取り扱う',
        description:
          'Atomics.pauseは、スピンロックで待つあいだCPUに短い休みを入れるメソッドです。共有メモリを複数のスレッドで扱うときの待ち方と合わせて説明します。',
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
        description:
          'Clipboard APIのwriteとreadを使うと、文字列だけでなく画像やHTMLもクリップボードに書き込めます。',
        createdAt: '2025-04-06T10:02:57.807Z',
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { name: '関連記事' }),
    ).toBeInTheDocument();
    const links = canvas.getAllByRole('link');
    await expect(links.map((link) => link.getAttribute('href'))).toStrictEqual([
      '/blog/atomics-pause',
      '/blog/screen-wake-lock',
      '/blog/async-clipboard',
    ]);
  },
});

export const Empty = meta.story({
  args: { blogs: [] },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole('heading', { name: '関連記事' }),
    ).not.toBeInTheDocument();
  },
});
