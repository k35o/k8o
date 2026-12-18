import { describe, expect, it } from 'vitest';

import { between } from './between';

describe('between', () => {
  it('minとmaxの間の値の場合はそのまま返す', () => {
    expect(between(5, 0, 10)).toBe(5);
  });

  it('minより小さい場合はminを返す', () => {
    expect(between(-5, 0, 10)).toBe(0);
  });

  it('maxより大きい場合はmaxを返す', () => {
    expect(between(15, 0, 10)).toBe(10);
  });
});
