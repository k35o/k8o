import { describe, expect, it } from 'vitest';

import { shuffle } from './shuffle';

describe('shuffle', () => {
  it('元の要素をすべて保持する', () => {
    const input = [1, 2, 3, 4, 5];
    expect([...shuffle(input)].toSorted((a, b) => a - b)).toStrictEqual(input);
  });

  it('元の配列を破壊しない', () => {
    const input = [1, 2, 3];
    shuffle(input);
    expect(input).toStrictEqual([1, 2, 3]);
  });

  it('空配列はそのまま空配列を返す', () => {
    expect(shuffle([])).toStrictEqual([]);
  });

  it('要素が1つの場合はその要素を返す', () => {
    expect(shuffle([42])).toStrictEqual([42]);
  });
});
