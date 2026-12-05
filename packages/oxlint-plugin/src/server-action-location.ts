import type { ESTree, Rule } from 'vite-plus/lint/plugins';

import { parseAppSrcPath } from './app-src-path.ts';

const SERVER_ACTION_HOME_PATTERN = /^features\/[^/]+\/interface\//u;

export const isServerActionHome = (filename: string): boolean => {
  const location = parseAppSrcPath(filename);
  return location !== null && SERVER_ACTION_HOME_PATTERN.test(location.rel);
};

const serverDirectivesIn = (
  body: ESTree.Statement[] | ESTree.Directive[] | undefined,
): ESTree.Node[] =>
  (body ?? []).filter(
    (statement) =>
      statement.type === 'ExpressionStatement' &&
      'directive' in statement &&
      statement.directive === 'use server',
  );

export const serverActionLocation: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        "Server Actions（'use server'）を apps/*/src/features/*/interface に限定する",
    },
    messages: {
      outsideInterface:
        "'use server' は features/*/interface のファイルにだけ書く。アクションを interface に置き、呼ぶ側はそれを import する。",
    },
  },
  create(context) {
    if (parseAppSrcPath(context.filename) === null) {
      return {};
    }
    const report = (nodes: ESTree.Node[]): void => {
      if (isServerActionHome(context.filename)) {
        return;
      }
      for (const node of nodes) {
        context.report({ node, messageId: 'outsideInterface' });
      }
    };
    const checkFunction = (
      node: ESTree.Function | ESTree.ArrowFunctionExpression,
    ): void => {
      if (node.body?.type === 'BlockStatement') {
        report(serverDirectivesIn(node.body.body));
      }
    };
    return {
      Program(node) {
        report(serverDirectivesIn(node.body));
      },
      FunctionDeclaration: checkFunction,
      FunctionExpression: checkFunction,
      ArrowFunctionExpression: checkFunction,
    };
  },
};
