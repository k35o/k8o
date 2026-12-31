import { expect } from 'storybook/test';

import preview from '../../../../../.storybook/preview';
import { EmailLink } from './email-link';

const meta = preview.meta({
  component: EmailLink,
});

export const Primary = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'k8o@k8o.me にメールを送る' }),
    ).toHaveAttribute('href', 'mailto:k8o@k8o.me');
  },
});
