import { describe, expect, it } from 'vitest';

import { wordDiffOf } from './word-diff';

describe('wordDiffOf', () => {
  describe('正常系', () => {
    it('日本語の文を語のまとまりで比べる', () => {
      expect(
        wordDiffOf(
          '外側のクリックで閉じるダイアログは、JavaScriptで書いてきました。',
          '外側のクリックで閉じたいときは、JavaScriptを書いてきました。',
        ),
      ).toStrictEqual([
        { kind: 'same', text: '外側のクリックで' },
        { kind: 'removed', text: '閉じるダイアログ' },
        { kind: 'added', text: '閉じたいとき' },
        { kind: 'same', text: 'は、JavaScript' },
        { kind: 'removed', text: 'で' },
        { kind: 'added', text: 'を' },
        { kind: 'same', text: '書いてきました。' },
      ]);
    });

    it('直す前が空なら、まるごと足したものにする', () => {
      expect(wordDiffOf('', 'ここを足しました。')).toStrictEqual([
        { kind: 'added', text: 'ここを足しました。' },
      ]);
    });
  });
});
