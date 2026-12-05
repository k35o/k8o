import type { Rule } from 'vite-plus/lint/plugins';

import { parseAppSrcPath } from './app-src-path.ts';

const APPLICATION_PATTERN = /^features\/[^/]+\/application\//u;
const DATABASE_SPECIFIER_PATTERN = /^@repo\/(?:ai-)?database(?:\/|$)/u;
const WRITE_METHODS = new Set([
  'insert',
  'update',
  'delete',
  'transaction',
  'batch',
]);

export const applicationDbReadOnly: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'features/*/application から DB パッケージの値で書き込み（insert・update・delete・transaction・batch）をさせない',
    },
    messages: {
      write:
        "application で DB に書き込まない（'{{method}}'）。書き込みは features/*/infrastructure に切り出し、application はそれを呼ぶ。",
    },
  },
  create(context) {
    const location = parseAppSrcPath(context.filename);
    if (location === null || !APPLICATION_PATTERN.test(location.rel)) {
      return {};
    }
    const databaseBindings = new Set<string>();
    return {
      ImportDeclaration(node) {
        if (
          node.importKind === 'type' ||
          !DATABASE_SPECIFIER_PATTERN.test(node.source.value)
        ) {
          return;
        }
        for (const specifier of node.specifiers) {
          databaseBindings.add(specifier.local.name);
        }
      },
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type === 'MemberExpression' &&
          callee.object.type === 'Identifier' &&
          databaseBindings.has(callee.object.name) &&
          callee.property.type === 'Identifier' &&
          WRITE_METHODS.has(callee.property.name)
        ) {
          context.report({
            node,
            messageId: 'write',
            data: { method: callee.property.name },
          });
        }
      },
    };
  },
};
