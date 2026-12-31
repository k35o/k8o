import { describe, expect, it } from 'vitest';

import { renderedLinesOf } from './mdx-text';

describe('renderedLinesOf', () => {
  describe('正常系', () => {
    it('インラインコードとリンクの記法を外す', () => {
      expect(
        renderedLinesOf(
          '`closedby`属性は、[dialog](https://developer.mozilla.org/)を閉じます。',
        ),
      ).toStrictEqual(['closedby属性は、dialogを閉じます。']);
    });

    it('部品のタグは外し、インラインコードの中の山括弧は残す', () => {
      expect(
        renderedLinesOf('`<dialog>`要素は<Kbd>Esc</Kbd>で閉じます。'),
      ).toStrictEqual(['<dialog>要素はEscで閉じます。']);
    });

    it('強調とエスケープと文字参照は、描かれる文字にする', () => {
      expect(renderedLinesOf('*強調*と\\*と&amp;')).toStrictEqual([
        '強調と*と&',
      ]);
    });

    it('見出しと箇条書きの印を外し、段落の中の改行でも行を分ける', () => {
      expect(
        renderedLinesOf(
          '## はじめに\n\n- 一つ目\n  続きの行\n\n1. 二つ目\n\n> 引用',
        ),
      ).toStrictEqual(['はじめに', '一つ目', '続きの行', '二つ目', '引用']);
    });

    it('コードフェンスの行を落とし、コードの行はそのまま返す', () => {
      expect(renderedLinesOf('```js\ndialog.showModal();\n```')).toStrictEqual([
        'dialog.showModal();',
      ]);
    });

    it('画像は本文の文字にならないので外す', () => {
      expect(
        renderedLinesOf('![閉じる操作](/close.png)の図です。'),
      ).toStrictEqual(['の図です。']);
    });
  });

  describe('異常系', () => {
    it('閉じていない部品で読めない抜粋は、書いたままの行で返す', () => {
      expect(renderedLinesOf('<Callout>\n途中の文')).toStrictEqual([
        '<Callout>',
        '途中の文',
      ]);
    });
  });
});
