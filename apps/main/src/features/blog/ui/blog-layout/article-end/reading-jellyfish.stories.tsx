import preview from '../../../../../../.storybook/preview';
import { ReadingJellyfish } from './reading-jellyfish';

const meta = preview.meta({
  component: ReadingJellyfish,
});

export const Primary = meta.story();

export const Happy = meta.story({ args: { isHappy: true } });
