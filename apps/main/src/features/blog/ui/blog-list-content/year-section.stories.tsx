import { expect, within } from 'storybook/test';

import { codeCover } from '../../../../../.storybook/blog-cover-story';
import preview from '../../../../../.storybook/preview';
import { YearSection } from './year-section';

const meta = preview.meta({
  title: 'app/blog/year-section',
  component: YearSection,
  args: {
    year: 2024,
    blogs: [
      {
        id: 1,
        slug: 'first-post',
        tags: ['React'],
        title: '最初の記事',
        description: '最初の記事の説明',
        cover: codeCover('const [count, setCount] = useState(0);'),
        year: 2024,
        publishedOn: '2024年3月1日',
      },
      {
        id: 2,
        slug: 'second-post',
        tags: ['CSS'],
        title: '2番目の記事',
        description: null,
        cover: codeCover('.grid {', '  display: grid;', '}'),
        year: 2024,
        publishedOn: '2024年1月15日',
      },
    ],
  },
});

export const Primary = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole('heading', { level: 3, name: '2024年' }),
    ).toBeInTheDocument();

    const list = canvas.getByRole('list');
    await expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    await expect(
      within(list).getByRole('link', { name: '最初の記事' }),
    ).toBeInTheDocument();
    await expect(
      within(list).getByRole('link', { name: '2番目の記事' }),
    ).toBeInTheDocument();
  },
});
