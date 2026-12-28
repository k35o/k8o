import { describe, expect, it } from 'vitest';

import { paintLines } from './paint-lines.ts';
import type { CodeLine } from './paint-lines.ts';

const line = (text: string, className?: string): CodeLine => ({
  text,
  className,
  tokens: [{ content: text, style: { color: `色:${text}` } }],
});

const plain = (text: string): CodeLine => ({
  text,
  tokens: [{ content: text, style: {} }],
});

const original = [line('a'), line('b', 'mark'), line('}'), line('c')];

describe('paintLines', () => {
  describe('正常系', () => {
    it('書き換えていなければ、元の行を印ごと返す', () => {
      expect(paintLines('a\nb\n}\nc', original)).toStrictEqual(original);
    });

    it('書き換えた行だけを地の色にする', () => {
      expect(paintLines('a\nbb\n}\nc', original)).toStrictEqual([
        original[0],
        plain('bb'),
        original[2],
        original[3],
      ]);
    });

    it('あいだに行を足しても、前後の行の色と印を保つ', () => {
      expect(paintLines('a\nb\nx\n}\nc', original)).toStrictEqual([
        original[0],
        original[1],
        plain('x'),
        original[2],
        original[3],
      ]);
    });
  });

  describe('エッジケース', () => {
    it('動かした行は、印を外して色だけを写す', () => {
      expect(paintLines('b\na', original)).toStrictEqual([
        { text: 'b', tokens: original[1]?.tokens },
        { text: 'a', tokens: original[0]?.tokens },
      ]);
    });

    it('同じ字で終わる規則を1つ消すと、重ねる行も同じ数だけ減る', () => {
      const rules = [line('a {'), line('}'), line('b {'), line('}')];

      expect(paintLines('a {\n}', rules)).toStrictEqual(rules.slice(0, 2));
    });

    it('元のコードが無ければ、地の色の行にする', () => {
      expect(paintLines('a', [])).toStrictEqual([plain('a')]);
      expect(paintLines('', [])).toStrictEqual([plain('')]);
    });
  });
});
