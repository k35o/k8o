import type { ESTree, Rule } from 'vite-plus/lint/plugins';

const GROUPS = new Set(['正常系', '異常系', 'エッジケース']);
const TEST_FILE_PATTERN = /\.test\.tsx?$/u;

const isDescribeCall = (node: ESTree.Node): node is ESTree.CallExpression =>
  node.type === 'CallExpression' &&
  node.callee.type === 'Identifier' &&
  node.callee.name === 'describe';

const describeDepth = (node: ESTree.CallExpression): number => {
  let depth = 0;
  for (
    let current: ESTree.Node | null = node.parent;
    current !== null;
    current = current.parent
  ) {
    if (isDescribeCall(current)) {
      depth += 1;
    }
  }
  return depth;
};

export const describeGroups: Rule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'いちばん外の describe の直下の describe を、正常系・異常系・エッジケースに限る',
    },
    messages: {
      notGroup:
        'いちばん外の describe の直下には、正常系・異常系・エッジケースの describe だけを置く。機能ごとの describe は、その下に置く。',
    },
  },
  create(context) {
    if (!TEST_FILE_PATTERN.test(context.filename)) {
      return {};
    }
    return {
      CallExpression(node) {
        if (!isDescribeCall(node) || describeDepth(node) !== 1) {
          return;
        }
        const [title] = node.arguments;
        if (
          title?.type === 'Literal' &&
          typeof title.value === 'string' &&
          GROUPS.has(title.value)
        ) {
          return;
        }
        context.report({ node, messageId: 'notGroup' });
      },
    };
  },
};
