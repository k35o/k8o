import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { prepareRun } from '@repo/demo-sandbox/run';
import { readDemoSource } from '@repo/demo-sandbox/source';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseArticle } from './article';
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
  scriptPath: '/blog/a/demos/dots/script.js',
};

const articleDemos = readdirSync(join(cwd(), 'src/content/blog'))
  .filter((name) => !name.startsWith('.'))
  .flatMap((slug) =>
    readDemos(parseArticle(readFileSync(blogPath(slug), 'utf8')).tree).map(
      ({ name, html, css, js }) => ({ slug, name, html, css, js }),
    ),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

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
      String.raw`記事のどの例も、文書から読み戻した html と css が MDX と同じになる（</style は <\/style と書く）`,
      () => {
        vi.stubGlobal('location', { origin: 'https://k8o.me' });

        expect(articleDemos.length).toBeGreaterThan(100);
        for (const { slug, name, html, css } of articleDemos) {
          const scriptPath = `/blog/${slug}/demos/${name}/script.js`;

          expect(
            readDemoSource(buildDemoDocument({ name, html, css, scriptPath })),
          ).toStrictEqual({
            html,
            css,
            scriptUrl: `https://k8o.me${scriptPath}`,
          });
        }
      },
    );

    it('記事のどの例の js も、書き換えると実行できる（終わらない処理を止める acorn が読める構文で書く）', async () => {
      vi.stubGlobal('location', { origin: 'https://k8o.me' });

      const results = await Promise.all(
        articleDemos.map(async ({ slug, name, html, css, js }) => {
          const run = prepareRun(
            {
              document: buildDemoDocument({
                name,
                html,
                css,
                scriptPath: undefined,
              }),
              js,
            },
            { html, css, js: `${js}\n` },
          );
          return { slug, name, document: await run.document };
        }),
      );

      expect(results.length).toBeGreaterThan(100);
      expect(
        results.filter(({ document }) => typeof document !== 'string'),
      ).toStrictEqual([]);
    });
  });
});
