import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: { label: 'oxlint-plugin', color: 'yellow' },
    // fixture の *.test.ts は規則に当てる例で、テストとしては流さない
    exclude: [...configDefaults.exclude, 'tests/fixtures/**'],
  },
});
