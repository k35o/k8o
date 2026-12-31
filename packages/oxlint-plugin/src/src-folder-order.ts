import type { ESTree, Rule } from 'vite-plus/lint/plugins';

import {
  parseAppSrcPath,
  resolveInSrc,
  TEST_OR_STORY_PATTERN,
} from './app-src-path.ts';

const TOP_TO_BOTTOM = ['routes', 'layout', 'features', 'components', 'shared'];

const folderOf = (rel: string): string => rel.split('/')[0] ?? '';

export type SrcFolderOrderViolation = { from: string; to: string };

export const judgeSrcFolderOrder = (
  filename: string,
  specifier: string,
): SrcFolderOrderViolation | null => {
  const location = parseAppSrcPath(filename);
  if (location === null || TEST_OR_STORY_PATTERN.test(location.rel)) {
    return null;
  }
  const target = resolveInSrc(location.rel, specifier);
  if (target === null) {
    return null;
  }
  const from = folderOf(location.rel);
  const to = folderOf(target);
  if (!TOP_TO_BOTTOM.includes(from) || !TOP_TO_BOTTOM.includes(to)) {
    return null;
  }
  return TOP_TO_BOTTOM.indexOf(from) <= TOP_TO_BOTTOM.indexOf(to)
    ? null
    : { from, to };
};

export const srcFolderOrder: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'src のフォルダをまたぐ import を、routes → layout → features → components → shared の向きだけに限定する',
    },
    messages: {
      reversed:
        "src/{{from}} から src/{{to}} は読まない。読む向きは routes → layout → features → components → shared。'{{specifier}}' を使う処理は src/{{to}} に移すか、上の側から props か引数で渡す。",
    },
  },
  create(context) {
    const check = (
      source: ESTree.Expression | ESTree.StringLiteral | null | undefined,
    ): void => {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') {
        return;
      }
      const violation = judgeSrcFolderOrder(context.filename, source.value);
      if (violation === null) {
        return;
      }
      context.report({
        node: source,
        messageId: 'reversed',
        data: { ...violation, specifier: source.value },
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
