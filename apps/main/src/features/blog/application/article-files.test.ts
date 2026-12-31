import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { parseAnnotations } from '@repo/code-highlight/parser';
import { highlightCode } from '@repo/code-highlight/tokenize';
import type { Nodes } from 'mdast';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { getFrontmatter } from '@/shared/mdx/frontmatter';
import { esmImportSources, mdxParser } from '@/shared/mdx/mdx-tree';

import { readDemos } from './demos';
import { collectLinkCardHrefs } from './link-card-urls';
import { blogCoverImagePath, blogPath } from './path';

// macOS の .DS_Store のような隠しファイルだけを外す。直下に置いた foo.mdx のような誤りは、
// slug として blogPath に渡して落とす
const slugs = readdirSync(join(cwd(), 'src/content/blog')).filter(
  (name) => !name.startsWith('.'),
);

const parse = (slug: string) =>
  mdxParser.parse(readFileSync(blogPath(slug), 'utf8'));

const defaultImports = (slug: string): Map<string, string> =>
  new Map(
    parse(slug)
      .children.flatMap((node) =>
        node.type === 'mdxjsEsm' ? (node.data?.estree?.body ?? []) : [],
      )
      .flatMap((statement) =>
        statement.type === 'ImportDeclaration'
          ? statement.specifiers.flatMap((specifier) =>
              specifier.type === 'ImportDefaultSpecifier'
                ? [[specifier.local.name, String(statement.source.value)]]
                : [],
            )
          : [],
      ),
  );

const attributeValue = (
  node: Extract<Nodes, { type: 'mdxJsxFlowElement' | 'mdxJsxTextElement' }>,
  name: string,
): string | undefined => {
  for (const attribute of node.attributes) {
    if (attribute.type === 'mdxJsxAttribute' && attribute.name === name) {
      return typeof attribute.value === 'string'
        ? attribute.value
        : attribute.value?.value;
    }
  }
  return undefined;
};

const collectImageSources = (node: Nodes): Array<string | undefined> => {
  const children =
    'children' in node
      ? node.children.flatMap((child) => collectImageSources(child))
      : [];
  return (node.type === 'mdxJsxFlowElement' ||
    node.type === 'mdxJsxTextElement') &&
    (node.name === 'Image' || node.name === 'FloatImage')
    ? [attributeValue(node, 'src'), ...children]
    : children;
};

// 1 字の幅。日本語の字は半角の 2 字ぶんに数える
const lineWidth = (line: string): number =>
  Array.from(line).reduce(
    (width, char) => width + ((char.codePointAt(0) ?? 0) < 256 ? 1 : 2),
    0,
  );

const MAX_COVER_LINES = 6;
const MAX_COVER_WIDTH = 40;

const covers = await Promise.all(
  slugs.map(async (slug) => {
    const { cover, description } = await getFrontmatter(blogPath(slug));
    return { slug, cover, description };
  }),
);

const codeCovers = covers.flatMap(({ slug, cover }) =>
  cover?.kind === 'code' ? [{ slug, lang: cover.lang, code: cover.code }] : [],
);

const imageCoverSlugs = covers.flatMap(({ slug, cover }) =>
  cover?.kind === 'image' ? [slug] : [],
);

const unparsedAnnotations = (node: Nodes): string[] => {
  if (node.type === 'code') {
    return parseAnnotations(node.value)
      .code.split('\n')
      .filter((line) => line.includes('[!'));
  }
  return 'children' in node
    ? node.children.flatMap((child) => unparsedAnnotations(child))
    : [];
};

const imageSlugs = slugs.filter(
  (slug) => collectImageSources(parse(slug)).length > 0,
);

const linkCardMetadataHrefs = new Set(
  Object.keys(
    JSON.parse(
      readFileSync(join(cwd(), 'src/content/link-card-metadata.json'), 'utf8'),
    ),
  ),
);

const tokenNames = new Set(
  Array.from(
    readFileSync(
      createRequire(import.meta.url).resolve('@k8ordo/ui/tokens.css'),
      'utf8',
    ).matchAll(/^\s*(?<name>--[\w-]+)\s*:/gmu),
    (match) => match.groups?.['name'],
  ),
);

const namesIn = (code: string, pattern: RegExp): Set<string | undefined> =>
  new Set(
    Array.from(code.matchAll(pattern), (match) => match.groups?.['name']),
  );

const undeclaredTokens = (slug: string): string[] =>
  readDemos(parse(slug)).flatMap((demo) => {
    const code = [demo.html, demo.css, demo.js, demo.tsx].join('\n');
    const declared = namesIn(
      code,
      /(?<!var\(\s*)(?<![\w-])(?<name>--[\w-]+)/gu,
    );
    return Array.from(namesIn(code, /var\(\s*(?<name>--[\w-]+)/gu))
      .filter((name) => tokenNames.has(name) && !declared.has(name))
      .map((name) => `demo="${demo.name}": ${String(name)}`);
  });

describe('src/content/blog の記事', () => {
  describe('正常系', () => {
    it('記事がある', () => {
      expect(slugs.length).toBeGreaterThan(0);
    });

    it.each(slugs)('%s に article.mdx がある', (slug) => {
      expect(existsSync(blogPath(slug))).toBe(true);
    });

    it.each(slugs)('%s の MDX は @/ を import しない', (slug) => {
      expect(
        esmImportSources(parse(slug)).filter((source) =>
          source.startsWith('@/'),
        ),
      ).toStrictEqual([]);
    });

    // MDX の props は型検査が効かず、?img を忘れると幅と高さの無い img を描く
    it.each(imageSlugs)(
      '%s の Image と FloatImage には、?img を付けて import した画像を渡す',
      (slug) => {
        const imports = defaultImports(slug);

        expect(
          collectImageSources(parse(slug))
            .map((name) => imports.get(name ?? '') ?? name)
            .filter((source) => source?.endsWith('?img') !== true),
        ).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の LinkCard の href は、すべて src/content/link-card-metadata.json にある（無ければ generate:link-card-metadata を流す）',
      (slug) => {
        expect(
          collectLinkCardHrefs(readFileSync(blogPath(slug), 'utf8')).filter(
            (href) => !linkCardMetadataHrefs.has(href),
          ),
        ).toStrictEqual([]);
      },
    );

    it('src/content/link-card-metadata.json にあるのは、記事の LinkCard の href だけである', () => {
      const hrefs = slugs.flatMap((slug) =>
        collectLinkCardHrefs(readFileSync(blogPath(slug), 'utf8')),
      );

      expect(linkCardMetadataHrefs).toStrictEqual(new Set(hrefs));
    });

    it.each(codeCovers)(
      '$slug の cover のコードは、一覧と OG で切れずに読める、6 行・半角 40 字（日本語は 20 字）までで書く',
      ({ code }) => {
        const lines = code.split('\n');

        expect(lines.length).toBeLessThanOrEqual(MAX_COVER_LINES);
        expect(
          lines.filter((line) => lineWidth(line) > MAX_COVER_WIDTH),
        ).toStrictEqual([]);
      },
    );

    it.each(codeCovers)(
      '$slug の cover の言語（$lang）は、色付けに対応している',
      async ({ code, lang }) => {
        await expect(highlightCode(code, lang)).resolves.toHaveLength(
          code.split('\n').length,
        );
      },
    );

    it.each(imageCoverSlugs)(
      '%s の cover の画像は、横 5 : 縦 2 にする',
      async (slug) => {
        const { width, height } = await sharp(
          blogCoverImagePath(slug),
        ).metadata();

        expect(width * 2).toBe(height * 5);
      },
    );

    it('cover の無い記事には、一覧のカードに代わりに出す description を書く', () => {
      expect(
        covers
          .filter(({ cover, description }) => cover === null && !description)
          .map(({ slug }) => slug),
      ).toStrictEqual([]);
    });

    it('_images/cover.png があるのは、cover に image を書いた記事だけである', () => {
      expect(
        slugs.filter((slug) => existsSync(blogCoverImagePath(slug))),
      ).toStrictEqual(imageCoverSlugs);
    });

    it.each(slugs)(
      '%s のコードブロックに、注釈として読めない [!…] の行が残っていない（残った行は記事と Markdown にそのまま出る）',
      (slug) => {
        expect(unparsedAnnotations(parse(slug))).toStrictEqual([]);
      },
    );

    it.each(slugs)(
      '%s の動く例（demo のメタを書いたコードブロック）は、HTML・CSS・JS で隣り合わせに書いてある',
      (slug) => {
        expect(() => readDemos(parse(slug))).not.toThrow();
      },
    );

    it.each(slugs)(
      '%s の動く例は、自分で宣言していない @k8ordo/ui のトークンを読まない（例の文書にはトークンが入っているので記事では解け、コードを写した先では解けない）',
      (slug) => {
        expect(undeclaredTokens(slug)).toStrictEqual([]);
      },
    );
  });
});
