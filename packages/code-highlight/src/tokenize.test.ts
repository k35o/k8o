import { describe, expect, it } from 'vitest';

import { highlightCode } from './tokenize.ts';

describe('highlightCode (server)', () => {
  describe('正常系', () => {
    it('コメントは、ライトとダークのどちらも 4.5:1 に届く色に差し替えて出す', async () => {
      await expect(highlightCode('// note', 'ts')).resolves.toStrictEqual([
        [{ content: '// note', light: '#5a5a60', dark: '#939aa7' }],
      ]);
    });

    it('行ごとに分け、つなげると元のコードに戻る', async () => {
      const code = 'const a = 1;\n\nconst b = [a, a];';

      const lines = await highlightCode(code, 'js');

      expect(
        lines.map((line) => line.map(({ content }) => content).join('')),
      ).toStrictEqual(code.split('\n'));
    });
  });

  describe('異常系', () => {
    it('読み込んでいない言語は、ただの文字として描かずに投げる', async () => {
      await expect(highlightCode('a', 'tss')).rejects.toThrow(/tss/u);
    });
  });
});
