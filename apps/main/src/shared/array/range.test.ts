import { describe, expect, it } from 'vitest';

import { range } from './range';

describe('range', () => {
  it('start以上end未満の配列を返す', () => {
    expect(range(2, 5)).toStrictEqual([2, 3, 4]);
  });

  it('startとendが同じ場合は空配列を返す', () => {
    expect(range(3, 3)).toStrictEqual([]);
  });

  it('startがendより大きい場合は空配列を返す', () => {
    expect(range(5, 3)).toStrictEqual([]);
  });
});
