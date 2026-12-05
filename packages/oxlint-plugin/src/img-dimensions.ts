import type { Rule } from 'vite-plus/lint/plugins';

const REQUIRED_ATTRIBUTES = ['width', 'height'];

export const imgDimensions: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description: '素の img に width と height を書かせる',
    },
    messages: {
      missing:
        'img には width と height を書く。読み込む前から場所を取り、描けたときにレイアウトがずれないようにする。',
    },
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'img') {
          return;
        }
        if (
          node.attributes.some(
            (attribute) => attribute.type === 'JSXSpreadAttribute',
          )
        ) {
          return;
        }
        const names = new Set(
          node.attributes.flatMap((attribute) =>
            attribute.type === 'JSXAttribute' &&
            attribute.name.type === 'JSXIdentifier'
              ? [attribute.name.name]
              : [],
          ),
        );
        if (!REQUIRED_ATTRIBUTES.every((name) => names.has(name))) {
          context.report({ node, messageId: 'missing' });
        }
      },
    };
  },
};
