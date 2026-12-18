import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      TZ: 'UTC',
    },
    name: { label: 'og', color: 'magenta' },
    includeSource: ['src/**/*.{ts,tsx}'],
  },
});
