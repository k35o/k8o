import type { ESTree, Rule } from 'vite-plus/lint/plugins';

const ROUTE_FILE_PATTERN = /\/apps\/main\/src\/routes\/(?:.+\/)?route\.ts$/u;

const propertyNamed = (
  object: ESTree.ObjectExpression,
  name: string,
): ESTree.ObjectProperty | undefined =>
  object.properties.find(
    (property): property is ESTree.ObjectProperty =>
      property.type === 'Property' &&
      ((property.key.type === 'Identifier' &&
        property.key.name.toLowerCase() === name) ||
        (property.key.type === 'Literal' &&
          typeof property.key.value === 'string' &&
          property.key.value.toLowerCase() === name)),
  );

const isErrorStatus = (init: ESTree.ObjectExpression): boolean => {
  const status = propertyNamed(init, 'status')?.value;
  return (
    status?.type === 'Literal' &&
    typeof status.value === 'number' &&
    status.value >= 400
  );
};

const lacksContentType = (init: ESTree.Node | undefined): boolean => {
  if (init === undefined) {
    return true;
  }
  if (init.type !== 'ObjectExpression' || isErrorStatus(init)) {
    return false;
  }
  const headers = propertyNamed(init, 'headers')?.value;
  if (headers === undefined) {
    return true;
  }
  return (
    headers.type === 'ObjectExpression' &&
    propertyNamed(headers, 'content-type') === undefined
  );
};

export const routeContentType: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'main の route.ts の Response に Content-Type を書かせる',
    },
    messages: {
      missing:
        'route.ts の Response には Content-Type を書く。ビルドが書いたファイルは、GET が答えた型で配られる。',
    },
  },
  create(context) {
    if (!ROUTE_FILE_PATTERN.test(context.filename.replaceAll('\\', '/'))) {
      return {};
    }
    return {
      NewExpression(node) {
        if (
          node.callee.type === 'Identifier' &&
          node.callee.name === 'Response' &&
          lacksContentType(node.arguments[1])
        ) {
          context.report({ node, messageId: 'missing' });
        }
      },
    };
  },
};
