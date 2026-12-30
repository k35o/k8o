import preview from '../../../../.storybook/preview';
import { BlackHoleProvider } from '../black-hole-state/black-hole-state';
import { BlackHoleIndex } from './black-hole-index';

const meta = preview.meta({
  title: 'app/black-hole/black-hole-index',
  component: BlackHoleIndex,
  decorators: [
    (Story) => (
      <BlackHoleProvider>
        <Story />
      </BlackHoleProvider>
    ),
  ],
});

export const Primary = meta.story();
