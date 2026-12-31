import type { Element, Root } from 'hast';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';

import rehypeCodeHighlight from './index.ts';

const codeBlock = (lang: string, code: string): Root => ({
  type: 'root',
  children: [
    {
      type: 'element',
      tagName: 'pre',
      properties: {},
      children: [
        {
          type: 'element',
          tagName: 'code',
          properties: { className: [`language-${lang}`] },
          children: [{ type: 'text', value: code }],
        },
      ],
    },
  ],
});

const highlight = async (tree: Root): Promise<void> => {
  await unified().use(rehypeCodeHighlight).run(tree);
};

const spansOf = (node: Root | Element, text: string): Element[] =>
  node.children.flatMap((child) => {
    if (child.type !== 'element') return [];
    const [only, ...rest] = child.children;
    const own =
      child.tagName === 'span' &&
      rest.length === 0 &&
      only?.type === 'text' &&
      only.value === text
        ? [child]
        : [];
    return [...own, ...spansOf(child, text)];
  });

const colorsOf = (span: Element): Record<string, string> =>
  Object.fromEntries(
    String(span.properties.style)
      .split(';')
      .map((declaration) => declaration.split(':'))
      .filter(([name]) => name === 'color' || name === '--shiki-dark'),
  );

describe('rehypeCodeHighlight', () => {
  describe('正常系', () => {
    it('コメントは light・dark ともに 4.5:1 に届く色に差し替えて出す', async () => {
      const tree = codeBlock('ts', '// note');

      await highlight(tree);

      expect(spansOf(tree, '// note').map(colorsOf)).toStrictEqual([
        { color: '#5a5a60', '--shiki-dark': '#939aa7' },
      ]);
    });

    it.each(['js', 'sh', 'yml', 'md'])(
      '別名の %s で書いても色を付ける',
      async (lang) => {
        const tree = codeBlock(lang, 'a');

        await highlight(tree);

        expect(JSON.stringify(tree)).toContain('--shiki-dark');
      },
    );
  });

  describe('異常系', () => {
    it('読み込んでいない言語は、色を付けずに通さず投げる', async () => {
      await expect(highlight(codeBlock('tss', 'a'))).rejects.toThrow(
        'コードブロックの言語 tss を読み込んでいない',
      );
    });
  });

  describe('エッジケース', () => {
    it('text は、文法が無くても投げない', async () => {
      await expect(highlight(codeBlock('text', 'a'))).resolves.toBeUndefined();
    });
  });
});
