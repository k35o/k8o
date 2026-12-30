import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import type { Nodes, Root } from 'mdast';
import { describe, expect, it } from 'vitest';

import { getFrontmatter } from '@/shared/mdx/frontmatter';
import {
  isMdxJsxElement,
  mdxParser,
  stringAttribute,
} from '@/shared/mdx/mdx-tree';

import { readDemos } from './demos';
import { blogPath } from './path';

const slugs = readdirSync(join(cwd(), 'src/content/blog')).filter(
  (name) => !name.startsWith('.'),
);

const featureArticleSlugs = (
  await Promise.all(
    slugs.map(async (slug) => ({
      slug,
      featureIds: (await getFrontmatter(blogPath(slug))).featureIds ?? [],
    })),
  )
)
  .filter(({ featureIds }) => featureIds.length > 0)
  .map(({ slug }) => slug);

const parse = (slug: string): Root =>
  mdxParser.parse(readFileSync(blogPath(slug), 'utf8'));

const descendants = (node: Nodes): Nodes[] => [
  node,
  ...('children' in node
    ? node.children.flatMap((child) => descendants(child))
    : []),
];

const nodesOf = (slug: string): Nodes[] => descendants(parse(slug));

const plainText = (node: Nodes): string =>
  'value' in node
    ? node.value
    : 'children' in node
      ? node.children.map((child) => plainText(child)).join('')
      : '';

const lineOf = (node: Nodes): string =>
  `L${String(node.position?.start.line ?? '?')}`;

const jsxElementsNamed = (nodes: Nodes[], names: string[]): Nodes[] =>
  nodes.filter(
    (node) =>
      isMdxJsxElement(node) && node.name !== null && names.includes(node.name),
  );

const DARK_CLASS_PATTERN =
  /\bclass(?:Name)?=["'][^"']*\bdark(?![\w-])|classList\.\w+\(\s*["']dark["']|\.dark(?![\w-])/u;

const layerOrder = (css: string): string[] => [
  ...new Set(
    Array.from(
      css.matchAll(/@layer\s+([\w\s,.-]+?)\s*[;{]/gu),
      ([, names = '']) => names.split(',').map((name) => name.trim()),
    ).flat(),
  ),
];

const SITE_FILE_URL_PATTERN =
  /(?:src|href)=["']?(\/[^"'\s>]+)|url\(\s*["']?(\/[^"')\s]+)|["'`](\/[\w./-]+\.[a-z\d]+)["'`]/gu;

const publicDir = join(cwd(), 'public');

const misplacedDemoFiles = (slug: string): string[] =>
  readDemos(parse(slug))
    .flatMap((demo) =>
      Array.from(
        [demo.html, demo.css, demo.js, demo.tsx]
          .join('\n')
          .matchAll(SITE_FILE_URL_PATTERN),
        ([, attribute, cssUrl, literal]) =>
          (attribute ?? cssUrl ?? literal ?? '').replace(/[?#].*$/u, ''),
      ),
    )
    .filter((url) => !url.startsWith('//'))
    .filter(
      (url) =>
        !existsSync(join(publicDir, url)) || !url.startsWith(`/demos/${slug}/`),
    );

describe('src/content/blog の記事の書式', () => {
  describe('正常系', () => {
    it.each(slugs)('%s の本文は太字を使わない', (slug) => {
      expect(
        nodesOf(slug)
          .filter((node) => node.type === 'strong')
          .map((node) => `${lineOf(node)} ${plainText(node)}`),
      ).toStrictEqual([]);
    });

    it.each(slugs)('%s のコードブロックは言語を書く', (slug) => {
      expect(
        nodesOf(slug)
          .filter((node) => node.type === 'code' && node.lang == null)
          .map(lineOf),
      ).toStrictEqual([]);
    });

    it.each(slugs)('%s の本文は Markdown のテーブルを書かない', (slug) => {
      expect(
        nodesOf(slug)
          .filter(
            (node) =>
              node.type === 'paragraph' &&
              /^\s*\|.*\|\s*$/mu.test(plainText(node)),
          )
          .map(lineOf),
      ).toStrictEqual([]);
    });

    it.each(slugs)(
      '%s の H1 は1つだけで、frontmatter の title と同じ',
      async (slug) => {
        const { title } = await getFrontmatter(blogPath(slug));
        expect(
          nodesOf(slug)
            .filter((node) => node.type === 'heading' && node.depth === 1)
            .map(plainText),
        ).toStrictEqual([title]);
      },
    );

    it.each(slugs)('%s は同じ見出しを2度使わない', (slug) => {
      const headings = nodesOf(slug)
        .filter((node) => node.type === 'heading')
        .map(plainText);
      expect(
        headings.filter((text, index) => headings.indexOf(text) !== index),
      ).toStrictEqual([]);
    });

    it.each(slugs)('%s のリンクは行き先を持つ', (slug) => {
      expect(
        nodesOf(slug)
          .filter((node) => node.type === 'link' && node.url.trim() === '')
          .map(lineOf),
      ).toStrictEqual([]);
    });

    // cover.png は OG の絵にも使い、satori が AVIF を読めないので PNG で置く
    it.each(slugs)(
      '%s の _images/ には、cover.png のほかは AVIF だけを置く',
      (slug) => {
        const imagesDir = join(cwd(), 'src/content/blog', slug, '_images');
        expect(
          existsSync(imagesDir)
            ? readdirSync(imagesDir).filter(
                (name) =>
                  !name.startsWith('.') &&
                  name !== 'cover.png' &&
                  !name.endsWith('.avif'),
              )
            : [],
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)('%s の Image と FloatImage は alt を持つ', (slug) => {
      expect(
        jsxElementsNamed(nodesOf(slug), ['Image', 'FloatImage'])
          .filter(
            (node) =>
              isMdxJsxElement(node) &&
              !node.attributes.some(
                (attribute) =>
                  attribute.type === 'mdxJsxAttribute' &&
                  attribute.name === 'alt',
              ),
          )
          .map(lineOf),
      ).toStrictEqual([]);
    });

    it.each(slugs)(
      '%s は見出し・リンク・表を JSX の素の要素で書かない',
      (slug) => {
        expect(
          jsxElementsNamed(nodesOf(slug), [
            'h1',
            'h2',
            'h3',
            'h4',
            'h5',
            'h6',
            'a',
            'table',
          ]).map(lineOf),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の数式は、カンマで区切った数のカンマの後ろに空白を書く（Temml が1つの数にまとめるため）',
      (slug) => {
        expect(
          nodesOf(slug)
            .filter(
              (node) =>
                (node.type === 'inlineMath' || node.type === 'math') &&
                /\d,\d/u.test(node.value),
            )
            .map(lineOf),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の frontmatter は読めて、updatedAt が createdAt より前でない',
      async (slug) => {
        const { createdAt, updatedAt } = await getFrontmatter(blogPath(slug));
        expect(Date.parse(updatedAt)).toBeGreaterThanOrEqual(
          Date.parse(createdAt),
        );
      },
    );

    it.each(featureArticleSlugs)(
      'Web 機能の記事 %s は description を書く',
      async (slug) => {
        const { description } = await getFrontmatter(blogPath(slug));
        expect(description?.trim() ?? '').not.toBe('');
      },
    );

    it.each(featureArticleSlugs)(
      'Web 機能の記事 %s の title は機能名だけにせず、日本語の句を含む',
      async (slug) => {
        const { title } = await getFrontmatter(blogPath(slug));
        expect(title).toMatch(
          /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
        );
      },
    );

    it.each(slugs)(
      '%s の BrowserSupportStatus の featureId は、すべて frontmatter の featureIds にある',
      async (slug) => {
        const { featureIds = [] } = await getFrontmatter(blogPath(slug));
        expect(
          jsxElementsNamed(nodesOf(slug), ['BrowserSupportStatus'])
            .flatMap((node) =>
              isMdxJsxElement(node) ? [stringAttribute(node, 'featureId')] : [],
            )
            .filter((id) => id === undefined || !featureIds.includes(id)),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の動く例は、固定の文字列でない値を HTML として入れず、location の query・hash を読まない',
      (slug) => {
        expect(
          readDemos(parse(slug)).flatMap((demo) =>
            [demo.js, demo.tsx].flatMap((code) =>
              Array.from(
                code.matchAll(
                  /\.(?:inner|outer)HTML\s*=(?!\s*'[^'\n]*'\s*;)|insertAdjacentHTML|location\.(?:search|hash)/gu,
                ),
                (match) => `demo="${demo.name}": ${match[0]}`,
              ),
            ),
          ),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の動く例は html に script を書かない（記事の CSP は js と tsx のブロックの分だけを許すので、書いても動かない）',
      (slug) => {
        expect(
          readDemos(parse(slug))
            .filter((demo) => /<script\b/iu.test(demo.html))
            .map((demo) => demo.name),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の動く例は prefers-color-scheme を読まない（配色は記事が postMessage で送る）',
      (slug) => {
        expect(
          readDemos(parse(slug))
            .filter((demo) =>
              /prefers-color-scheme/u.test(
                [demo.css, demo.js, demo.tsx].join('\n'),
              ),
            )
            .map((demo) => demo.name),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の動く例が読むサイトのファイルは、public/demos の、記事の slug のディレクトリに置く（ほかは例の CSP が止める）',
      (slug) => {
        expect(misplacedDemoFiles(slug)).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の動く例は dark のクラスを使わない（例の文書には初めから .dark の規則がある）',
      (slug) => {
        expect(
          readDemos(parse(slug))
            .filter((demo) =>
              DARK_CLASS_PATTERN.test(
                [demo.html, demo.css, demo.js, demo.tsx].join('\n'),
              ),
            )
            .map((demo) => demo.name),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の動く例の @layer に base を書くなら最初に並べる（例の文書には初めから base のレイヤーがある）',
      (slug) => {
        expect(
          readDemos(parse(slug))
            .filter((demo) => layerOrder(demo.css).indexOf('base') > 0)
            .map((demo) => demo.name),
        ).toStrictEqual([]);
      },
    );
  });
});
