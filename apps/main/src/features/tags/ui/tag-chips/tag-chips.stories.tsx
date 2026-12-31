import preview from '../../../../../.storybook/preview';
import { TagChips } from './tag-chips';

const meta = preview.meta({
  component: TagChips,
});

export const WithCount = meta.story({
  args: {
    tags: [
      { id: 1, name: 'JavaScript', count: 44, major: true },
      { id: 2, name: 'CSS', count: 33, major: true },
      { id: 3, name: 'a11y', count: 3, major: true },
      { id: 4, name: 'Container Queries', count: 2, major: false },
      { id: 5, name: '@types/react', count: 2, major: false },
      { id: 6, name: '正規表現', count: 1, major: false },
    ],
  },
});

export const NameOnly = meta.story({
  args: {
    tags: [
      { id: 1, name: 'Baseline 2026' },
      { id: 2, name: 'Baseline 2025' },
      { id: 3, name: 'JavaScript' },
      { id: 4, name: 'scroll' },
      { id: 5, name: 'Container Queries' },
      { id: 6, name: 'view-transitions' },
    ],
  },
});
