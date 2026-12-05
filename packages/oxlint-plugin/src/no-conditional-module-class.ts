import type { ESTree, Rule } from 'vite-plus/lint/plugins';

const CSS_MODULE_PATTERN = /\.module\.css$/u;

const isConditionalBranch = (node: ESTree.Node, parent: ESTree.Node): boolean =>
  (parent.type === 'ConditionalExpression' &&
    (parent.consequent === node || parent.alternate === node)) ||
  (parent.type === 'LogicalExpression' && parent.right === node);

const isInClassName = (node: ESTree.Node): boolean => {
  for (
    let current: ESTree.Node | null = node.parent;
    current !== null;
    current = current.parent
  ) {
    if (current.type === 'JSXAttribute') {
      return (
        current.name.type === 'JSXIdentifier' &&
        current.name.name === 'className'
      );
    }
  }
  return false;
};

const isConditional = (node: ESTree.Node): boolean => {
  let child = node;
  let { parent } = node;
  while (parent !== null && parent.type !== 'JSXAttribute') {
    if (isConditionalBranch(child, parent)) {
      return true;
    }
    child = parent;
    ({ parent } = parent);
  }
  return false;
};

export const noConditionalModuleClass: Rule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'CSS Modules のクラスを条件で付け外しさせず、状態を data-*・aria-* 属性で表させる',
    },
    messages: {
      conditional:
        "CSS Modules のクラスを条件で付け外ししない。状態は data-* か aria-* の属性にして、CSS は &[data-active='true'] のように属性で書く。",
    },
  },
  create(context) {
    const moduleBindings = new Set<string>();
    return {
      ImportDeclaration(node) {
        if (!CSS_MODULE_PATTERN.test(node.source.value)) {
          return;
        }
        for (const specifier of node.specifiers) {
          moduleBindings.add(specifier.local.name);
        }
      },
      MemberExpression(node) {
        if (
          node.object.type === 'Identifier' &&
          moduleBindings.has(node.object.name) &&
          isInClassName(node) &&
          isConditional(node)
        ) {
          context.report({ node, messageId: 'conditional' });
        }
      },
    };
  },
};
