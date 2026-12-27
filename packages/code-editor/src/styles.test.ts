import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

describe('styles.css', () => {
  describe('正常系', () => {
    it('規則をすべて components レイヤーに入れ、使う側の CSS を上書きしない', () => {
      const css = readFileSync(
        new URL('../styles/code-editor.css', import.meta.url),
        'utf8',
      ).replaceAll(/\/\*[\s\S]*?\*\//gu, '');

      expect(css.match(/^\S.*\{$/gmu)).toStrictEqual(['@layer components {']);
    });
  });
});
