import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { readDemoSource } from '@repo/demo-sandbox/source';
import { describe, expect, it } from 'vitest';

import { buildDemoDocument } from './demo-document';
import { readDemos } from './demos';
import { blogPath } from './path';

const stylesOf = (document: string): string[] =>
  Array.from(
    document.matchAll(/<style>\n(?<css>[\s\S]*?)\n<\/style>/gu),
    (match) => match.groups?.['css'] ?? '',
  );

const baseStyleOf = (document: string): string => {
  const [, base] = stylesOf(document);
  if (base === undefined) {
    throw new Error('下地の style が無い');
  }
  return base;
};

const demo = {
  name: 'dots',
  html: '<ul class="dots"></ul>',
  css: '.dots { display: flex; }',
  js: 'console.log(1);',
};

const articleDemos = readdirSync(join(cwd(), 'src/content/blog'))
  .filter((name) => !name.startsWith('.'))
  .flatMap((slug) =>
    readDemos(readFileSync(blogPath(slug), 'utf8')).map(
      ({ name, html, css, js }) => ({ slug, name, html, css, js }),
    ),
  );

describe('buildDemoDocument', () => {
  describe('正常系', () => {
    it('下地の前に @k8ordo/ui のトークンを、配られたファイルの文字のまま置く', () => {
      const tokens = readFileSync(
        createRequire(import.meta.url).resolve('@k8ordo/ui/tokens.css'),
        'utf8',
      );

      expect(stylesOf(buildDemoDocument(demo))).toStrictEqual([
        tokens,
        expect.stringContaining('color-scheme: light dark'),
      ]);
    });

    it('下地の部品の規則は詳細度を 0 にし、例の CSS が書いた規則が勝つ', () => {
      const base = baseStyleOf(buildDemoDocument(demo)).replaceAll(
        /\/\*[\s\S]*?\*\//gu,
        '',
      );
      const selectors = Array.from(
        base.matchAll(/^\s*[^\s@{}][^{}]*(?=\{)/gmu),
        ([selector]) => selector.trim(),
      ).filter((selector) => ![':root', 'body'].includes(selector));

      expect(selectors.join('\n')).toMatch(/button/u);
      expect(selectors.join('\n')).toMatch(/textarea/u);
      for (const selector of selectors) {
        expect(selector).toMatch(/^:where\(.*\)$/su);
      }
    });

    it(
      String.raw`記事のどの例も、文書から読み戻したコードが MDX と同じになる（</script は <\/script、</style は <\/style、<!-- は <!-\x2D と書く）`,
      () => {
        expect(articleDemos.length).toBeGreaterThan(100);
        for (const articleDemo of articleDemos) {
          expect({
            ...articleDemo,
            ...readDemoSource(buildDemoDocument(articleDemo)),
          }).toStrictEqual(articleDemo);
        }
      },
    );
  });
});
