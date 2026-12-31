import { expect, within } from 'storybook/test';

import preview from '../../../../../../.storybook/preview';
import { Stage } from './stage';

import styles from './stage.stories.module.css';

const meta = preview.meta({
  title: 'app/talks/slide-deck/stage',
  component: Stage,
  decorators: [
    (Story) => (
      <div className={styles.frame}>
        <Story />
      </div>
    ),
  ],
});

export const WithContent = meta.story({
  args: {
    children: (
      <>
        <h2>サンプル見出し</h2>
        <p>ステージは 16:9 を維持しながら親要素にフィットします。</p>
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('heading', { name: 'サンプル見出し' }),
    ).toBeInTheDocument();
  },
});
