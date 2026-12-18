import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      TZ: 'UTC',
    },
    name: { label: 'safe-fetch', color: 'red' },
    includeSource: ['src/**/*.{ts,tsx}'],
  },
});
