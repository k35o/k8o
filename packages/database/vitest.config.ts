import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: { label: 'database', color: 'green' },
    include: ['src/**/*.test.ts'],
  },
});
