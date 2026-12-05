import type { ESTree, Rule } from 'vite-plus/lint/plugins';

import { parseAppSrcPath } from './app-src-path.ts';

const GATE = 'getAllowedSession';
const INTERFACE_PATTERN = /^features\/[^/]+\/interface\//u;
const HANDLER_NAME_PATTERN = /^handle[A-Z]/u;

type FunctionNode = ESTree.Function | ESTree.ArrowFunctionExpression;

type ExportedFunction = { name: string; node: FunctionNode };

const isFunctionNode = (node: unknown): node is FunctionNode =>
  typeof node === 'object' &&
  node !== null &&
  'type' in node &&
  (node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression');

const callsGate = (node: unknown): boolean => {
  if (typeof node !== 'object' || node === null) {
    return false;
  }
  if (Array.isArray(node)) {
    return node.some((child) => callsGate(child));
  }
  if (
    'type' in node &&
    node.type === 'CallExpression' &&
    'callee' in node &&
    typeof node.callee === 'object' &&
    node.callee !== null &&
    'name' in node.callee &&
    node.callee.name === GATE
  ) {
    return true;
  }
  return Object.entries(node).some(
    ([key, child]) => key !== 'parent' && callsGate(child),
  );
};

const exportedFunctions = (
  declaration: ESTree.Declaration | null | undefined,
): ExportedFunction[] => {
  if (declaration?.type === 'FunctionDeclaration' && declaration.id !== null) {
    return [{ name: declaration.id.name, node: declaration }];
  }
  if (declaration?.type !== 'VariableDeclaration') {
    return [];
  }
  return declaration.declarations.flatMap((declarator) =>
    declarator.id.type === 'Identifier' && isFunctionNode(declarator.init)
      ? [{ name: declarator.id.name, node: declarator.init }]
      : [],
  );
};

export const requireSessionGate: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'ai の Server Actions と route が呼ぶ handle* に、getAllowedSession でのセッションの確かめを求める',
    },
    messages: {
      missingGate:
        "'{{name}}' は課金のある入口なので、本体で getAllowedSession() を待ち、許されていない利用者を止める。",
    },
  },
  create(context) {
    const location = parseAppSrcPath(context.filename);
    if (location?.app !== 'ai' || !INTERFACE_PATTERN.test(location.rel)) {
      return {};
    }
    let isServerActionFile = false;
    return {
      Program(node) {
        isServerActionFile = node.body.some(
          (statement) =>
            statement.type === 'ExpressionStatement' &&
            'directive' in statement &&
            statement.directive === 'use server',
        );
      },
      ExportNamedDeclaration(node) {
        for (const { name, node: fn } of exportedFunctions(node.declaration)) {
          const isEntry = isServerActionFile || HANDLER_NAME_PATTERN.test(name);
          if (isEntry && !callsGate(fn.body)) {
            context.report({
              node: fn,
              messageId: 'missingGate',
              data: { name },
            });
          }
        }
      },
    };
  },
};
