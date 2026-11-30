import { beforeAll, expect } from 'vitest';

beforeAll(() => {
  expect(matchMedia('(prefers-contrast: more)').matches).toBe(true);
});
