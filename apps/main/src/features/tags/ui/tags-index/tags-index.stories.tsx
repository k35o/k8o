import preview from '../../../../../.storybook/preview';
import { TagsIndex } from './tags-index';

const meta = preview.meta({
  component: TagsIndex,
});

export const Primary = meta.story({
  args: {
    tags: [
      { id: 1, name: 'JavaScript', blogCount: 43, talkCount: 1 },
      { id: 2, name: 'CSS', blogCount: 33, talkCount: 0 },
      { id: 3, name: 'React', blogCount: 5, talkCount: 1 },
      { id: 4, name: 'TypeScript', blogCount: 4, talkCount: 2 },
      { id: 5, name: 'a11y', blogCount: 3, talkCount: 0 },
      { id: 6, name: 'Container Queries', blogCount: 2, talkCount: 0 },
      { id: 7, name: '@types/react', blogCount: 1, talkCount: 1 },
      { id: 8, name: ':open', blogCount: 1, talkCount: 0 },
      { id: 9, name: 'Panda CSS', blogCount: 0, talkCount: 1 },
      { id: 10, name: 'グローバル属性', blogCount: 2, talkCount: 0 },
      { id: 11, name: '正規表現', blogCount: 1, talkCount: 0 },
    ],
  },
});
