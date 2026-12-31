import type { ESTree, Rule } from 'vite-plus/lint/plugins';

import {
  parseAppSrcPath,
  resolveInSrc,
  TEST_OR_STORY_PATTERN,
} from './app-src-path.ts';

const FEATURE_PATTERN = /^features\/([^/]+)\//u;

const parseFeature = (rel: string): string | null =>
  FEATURE_PATTERN.exec(rel)?.[1] ?? null;

export type FeatureOrderViolation =
  | { kind: 'reversed'; from: string; to: string }
  | { kind: 'unlisted'; feature: string };

export const judgeFeatureOrder = (
  filename: string,
  specifier: string,
  topToBottom: readonly string[],
): FeatureOrderViolation | null => {
  const location = parseAppSrcPath(filename);
  if (location === null || TEST_OR_STORY_PATTERN.test(location.rel)) {
    return null;
  }
  const target = resolveInSrc(location.rel, specifier);
  const from = parseFeature(location.rel);
  const to = target === null ? null : parseFeature(target);
  if (from === null || to === null || from === to) {
    return null;
  }
  const unlisted = [from, to].find((feature) => !topToBottom.includes(feature));
  if (unlisted !== undefined) {
    return { kind: 'unlisted', feature: unlisted };
  }
  return topToBottom.indexOf(from) < topToBottom.indexOf(to)
    ? null
    : { kind: 'reversed', from, to };
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export const featureOrder: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        '機能どうしの import を、設定に並べた順の上から下だけに限定する',
    },
    schema: [{ type: 'array', items: { type: 'string' }, uniqueItems: true }],
    messages: {
      reversed:
        "features/{{from}} から features/{{to}} は読まない。{{to}} のほうが上の機能で、読むと互いに読み合う形になる。'{{specifier}}' の関数や型は features/{{from}} に置くか、両方を読む側から引数で渡す。",
      unlisted:
        'features/{{feature}} の順が決まっていない。vite.config.ts の k8o/feature-order に、読む側が上になるように足す。',
    },
  },
  create(context) {
    const [topToBottom] = context.options;
    if (!isStringArray(topToBottom)) {
      throw new Error('k8o/feature-order に、機能の名前の配列を渡す。');
    }
    const check = (
      source: ESTree.Expression | ESTree.StringLiteral | null | undefined,
    ): void => {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') {
        return;
      }
      const violation = judgeFeatureOrder(
        context.filename,
        source.value,
        topToBottom,
      );
      if (violation === null) {
        return;
      }
      const { kind, ...data } = violation;
      context.report({
        node: source,
        messageId: kind,
        data: { ...data, specifier: source.value },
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
