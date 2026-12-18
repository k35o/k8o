import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      TZ: 'UTC',
    },
    name: { label: 'baseline', color: 'green' },
    includeSource: ['src/**/*.{ts,tsx}'],
  },
});
