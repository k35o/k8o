import { join } from 'node:path';
import { cwd } from 'node:process';

import { describe, expect, it } from 'vitest';

import { pdfDeckPath } from './path';

describe('pdfDeckPath', () => {
  describe('正常系', () => {
    it('slug から PDF のデッキのマニフェストのパスを生成する', () => {
      expect(pdfDeckPath('test-slug')).toBe(
        join(cwd(), 'public/talks/test-slug/deck.json'),
      );
    });
  });
});
