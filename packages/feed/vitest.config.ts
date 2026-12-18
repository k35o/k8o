import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      TZ: 'UTC',
    },
    name: { label: 'feed', color: 'cyan' },
    includeSource: ['src/**/*.{ts,tsx}'],
  },
});
