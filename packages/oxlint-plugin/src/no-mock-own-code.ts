import type { ESTree, Rule } from 'vite-plus/lint/plugins';

import { parseAppSrcPath, resolveInSrc } from './app-src-path.ts';

const DATABASE_SPECIFIER_PATTERN = /^@repo\/database(?:\/|$)/u;
const OWN_CODE_PATTERN =
  /^features\/[^/]+\/(?:application\/|infrastructure\/[^/]+-repository(?:\.ts)?$)/u;
const MOCK_METHODS = new Set(['mock', 'doMock']);

// vi.mock('./x') と vi.mock(import('./x')) の './x'
const mockedSpecifier = (node: ESTree.CallExpression): string | null => {
  const { callee } = node;
  if (
    callee.type !== 'MemberExpression' ||
    callee.object.type !== 'Identifier' ||
    callee.object.name !== 'vi' ||
    callee.property.type !== 'Identifier' ||
    !MOCK_METHODS.has(callee.property.name)
  ) {
    return null;
  }
  const [target] = node.arguments;
  const source = target?.type === 'ImportExpression' ? target.source : target;
  return source?.type === 'Literal' && typeof source.value === 'string'
    ? source.value
    : null;
};

export const noMockOwnCode: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'テストで、DB と features/*/application と features/*/infrastructure の repository を差し替えさせない',
    },
    messages: {
      ownCode:
        "'{{specifier}}' を差し替えない。自分のコードと DB は本物を動かし、差し替えるのは外への通信（infrastructure の *-source など）と時刻だけにする。api の DB はテストごとに空になるので、行を入れて結果を見る。DB の失敗は apps/api/src/testing/break-table.ts で起こす。",
    },
  },
  create(context) {
    const location = parseAppSrcPath(context.filename);
    if (location === null) {
      return {};
    }
    return {
      CallExpression(node) {
        const specifier = mockedSpecifier(node);
        if (
          specifier === null ||
          !(
            DATABASE_SPECIFIER_PATTERN.test(specifier) ||
            OWN_CODE_PATTERN.test(resolveInSrc(location.rel, specifier) ?? '')
          )
        ) {
          return;
        }
        context.report({ node, messageId: 'ownCode', data: { specifier } });
      },
    };
  },
};
