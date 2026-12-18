import type { ESTree, Rule } from 'vite-plus/lint/plugins';

import { parseAppSrcPath } from './app-src-path.ts';

const DATABASE_PACKAGE = '@repo/database';

const ALLOWED_LAYER_PATTERN =
  /^features\/[^/]+\/(?:infrastructure|application)\//u;
const APPS_WITHOUT_DATABASE = new Set(['main']);

export type DatabaseImportVerdict =
  | 'allowed'
  | 'foreignDatabase'
  | 'forbiddenLayer';

export const judgeDatabaseImport = (
  filename: string,
  specifier: string,
): DatabaseImportVerdict | null => {
  if (
    specifier !== DATABASE_PACKAGE &&
    !specifier.startsWith(`${DATABASE_PACKAGE}/`)
  ) {
    return null;
  }
  const location = parseAppSrcPath(filename);
  // apps/*/src の外（.storybook や packages など）は境界規約の対象外
  if (location === null) {
    return null;
  }
  if (APPS_WITHOUT_DATABASE.has(location.app)) {
    return 'foreignDatabase';
  }
  return ALLOWED_LAYER_PATTERN.test(location.rel)
    ? 'allowed'
    : 'forbiddenLayer';
};

export const databaseImportBoundary: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'DB パッケージ（@repo/database）の import を、その DB を持つ app の features/*/infrastructure（読み取りのみ features/*/application も可）に限定する',
    },
    messages: {
      foreignDatabase:
        "'{{specifier}}' はこの app の DB ではない。k8o の DB（@repo/database）は api だけが読み、main はビルドで @repo/api/build-data を呼ぶ。",
      forbiddenLayer:
        "'{{specifier}}' を import できるのは features/*/infrastructure（小さな読み取りは features/*/application も可）だけ。DBアクセスはそこへ切り出し、features の外や interface からはそれを呼ぶ。",
    },
  },
  create(context) {
    const check = (
      source: ESTree.Expression | ESTree.StringLiteral | null | undefined,
    ): void => {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') {
        return;
      }
      const verdict = judgeDatabaseImport(context.filename, source.value);
      if (verdict === null || verdict === 'allowed') {
        return;
      }
      context.report({
        node: source,
        messageId: verdict,
        data: { specifier: source.value },
      });
    };
    return {
      ImportDeclaration(node) {
        check(node.source);
      },
      ExportNamedDeclaration(node) {
        check(node.source);
      },
      ExportAllDeclaration(node) {
        check(node.source);
      },
      ImportExpression(node) {
        check(node.source);
      },
      TSImportType(node) {
        check(node.source);
      },
    };
  },
};
