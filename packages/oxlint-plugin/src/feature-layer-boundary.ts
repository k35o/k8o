import { posix } from 'node:path';

import type { ESTree, Rule } from 'vite-plus/lint/plugins';

import { parseAppSrcPath } from './app-src-path.ts';

const FEATURE_LAYER_PATTERN =
  /^features\/([^/]+)\/(ui|interface|application|infrastructure)(?:\/|$)/u;
const TEST_OR_STORY_PATTERN = /\.(?:test|stories)\.[cm]?[jt]sx?$/u;

type FeatureLayer = {
  feature: string;
  layer: string;
};

const parseFeatureLayer = (rel: string): FeatureLayer | null => {
  const match = FEATURE_LAYER_PATTERN.exec(rel);
  if (!match) {
    return null;
  }
  const [, feature, layer] = match;
  if (feature === undefined || layer === undefined) {
    return null;
  }
  return { feature, layer };
};

// specifier が指す先を、apps/<app>/src からの相対パスにする。src の中を指さなければ null
const resolveInSrc = (rel: string, specifier: string): string | null => {
  if (specifier.startsWith('@/')) {
    return specifier.slice(2);
  }
  if (!specifier.startsWith('.')) {
    return null;
  }
  const resolved = posix.join(posix.dirname(rel), specifier);
  return resolved.startsWith('..') ? null : resolved;
};

export type FeatureImportViolation =
  | 'outsideInnerLayer'
  | 'uiToInnerLayer'
  | 'innerLayerToUi'
  | 'interfaceToInfrastructure'
  | 'crossFeatureInfrastructure'
  | 'infrastructureToUpperLayer'
  | 'applicationToInterface';

export const judgeFeatureImport = (
  filename: string,
  specifier: string,
): FeatureImportViolation | null => {
  const location = parseAppSrcPath(filename);
  if (location === null || TEST_OR_STORY_PATTERN.test(location.rel)) {
    return null;
  }
  const target = resolveInSrc(location.rel, specifier);
  if (target === null) {
    return null;
  }
  const to = parseFeatureLayer(target);
  if (to === null) {
    return null;
  }
  const from = parseFeatureLayer(location.rel);
  const isEntryLayer = to.layer === 'ui' || to.layer === 'interface';
  if (from === null) {
    return isEntryLayer ? null : 'outsideInnerLayer';
  }
  if (from.layer === 'ui') {
    return isEntryLayer ? null : 'uiToInnerLayer';
  }
  if (to.layer === 'ui') {
    return 'innerLayerToUi';
  }
  if (from.layer === 'infrastructure' && to.layer !== 'infrastructure') {
    return 'infrastructureToUpperLayer';
  }
  if (from.feature !== to.feature) {
    return to.layer === 'infrastructure' ? 'crossFeatureInfrastructure' : null;
  }
  if (from.layer === 'interface' && to.layer === 'infrastructure') {
    return 'interfaceToInfrastructure';
  }
  return from.layer === 'application' && to.layer === 'interface'
    ? 'applicationToInterface'
    : null;
};

export const featureLayerBoundary: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'features の層（ui・interface・application・infrastructure）をまたぐ import の向きを限定する',
    },
    messages: {
      outsideInnerLayer:
        "features の外から import できるのは features/*/ui と features/*/interface だけ。'{{specifier}}' の関数や型は、その feature の interface から出して読む。",
      uiToInnerLayer:
        "ui から import できる features の層は ui と interface だけ。'{{specifier}}' の関数や型は、その feature の interface から出して読む。",
      innerLayerToUi:
        "interface・application・infrastructure から ui は読まない。'{{specifier}}' の関数や型は、読む側の層に置き、ui がそれを読む。",
      interfaceToInfrastructure:
        "interface から infrastructure は直に読まない。'{{specifier}}' を呼ぶユースケースを同じ feature の application に置き、interface はそれを呼ぶ。",
      crossFeatureInfrastructure:
        "別の feature の infrastructure は import しない。'{{specifier}}' の読み書きは、その feature の application か interface の関数を通す。",
      infrastructureToUpperLayer:
        "infrastructure から application と interface は読まない。'{{specifier}}' の型や定数は infrastructure に置くか、呼び出す application から引数で渡す。",
      applicationToInterface:
        "application から同じ feature の interface は読まない。'{{specifier}}' の関数や型は application に置き、interface がそれを読む。",
    },
  },
  create(context) {
    const check = (
      source: ESTree.Expression | ESTree.StringLiteral | null | undefined,
    ): void => {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') {
        return;
      }
      const violation = judgeFeatureImport(context.filename, source.value);
      if (violation === null) {
        return;
      }
      context.report({
        node: source,
        messageId: violation,
        data: { specifier: source.value },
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
