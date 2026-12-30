import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { parseAnnotations } from '@repo/code-highlight/parser';
import type { Nodes } from 'mdast';
import { describe, expect, it } from 'vitest';

import { esmImportSources, mdxParser } from '@/shared/mdx/mdx-tree';

import { readDemos } from './demos';
import { collectLinkCardHrefs } from './link-card-urls';
import { blogPath } from './path';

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
