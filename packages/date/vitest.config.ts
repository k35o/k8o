import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      TZ: 'UTC',
    },
    name: { label: 'date', color: 'yellow' },
    includeSource: ['src/**/*.{ts,tsx}'],
  },
});
