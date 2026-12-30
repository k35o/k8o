import { describe, expect, it } from 'vitest';

import { highlightCode } from './tokenize.ts';

describe('highlightCode (server)', () => {
  describe('正常系', () => {
    it('コメントは 4.5:1 に届く色 #939aa7 に差し替えて出す', async () => {
      const result = await highlightCode('// note', 'ts');

      expect(result.tokens.flat().map((token) => token.color)).toContain(
        '#939aa7',
      );
    });
  });

  describe('異常系', () => {
    it('読み込んでいない言語は、ただの文字として描かずに投げる', async () => {
      await expect(highlightCode('a', 'tss')).rejects.toThrow(/tss/u);
    });
  });
});
