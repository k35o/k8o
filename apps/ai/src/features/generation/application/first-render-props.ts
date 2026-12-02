import {
  evaluateVisibility,
  getByPath,
  resolvePropValue,
  resolveRepeatItemStatePath,
  resolveRepeatStatePath,
  splitRepeatVisibility,
  VisibilityConditionStrictSchema,
} from '@json-render/core';
import type { PropResolutionContext, Spec, UIElement } from '@json-render/core';

type RepeatScope = { item: unknown; index: number; basePath: string };

type FirstRenderElement = {
  elementKey: string;
  type: string;
  props: Record<string, unknown>;
  /** 値の中に形の壊れた `$cond` の条件があるので、式を解かずに書かれたまま残した prop。 */
  unresolved: string[];
};

type ElementShape = { visibleIsValid: boolean; unresolved: string[] };

/**
 * prop の値が、json-render が描くときに値へ置き換える式（`{ "$state": "/x" }` や `{ "$bindState": "/x" }`）か。
 */
export const isExpression = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.keys(value).some((key) => key.startsWith('$'));

/** spec の要素をキーで引く。elements が自分で持つキーだけを見る。 */
// spec.elements[key] は、constructor のような Object の継承したメンバーの名前でも値を返す
export const ownElement = (spec: Spec, key: string): UIElement | undefined =>
  Object.hasOwn(spec.elements, key) ? spec.elements[key] : undefined;

/** 要素の子のキー。`children` が配列でなければ空。 */
export const childrenOf = (element: UIElement): readonly string[] =>
  Array.isArray(element.children) ? element.children : [];

const isCondition = (value: unknown): boolean =>
  VisibilityConditionStrictSchema.safeParse(value).success;

// json-render の resolvePropValue は、次の式を $cond より先に（resolvedBeforeCond）、または後に（resolvedAfterCond）
// 見て値に置き換え、中に書いた $cond は評価しない。$computed は、関数を登録していないので args を解かない。式の判定の
// 関数は export されていないので、resolvePropValue と同じ判定を同じ順に書く
const resolvedBeforeCond = (value: object): boolean =>
  ('$state' in value && typeof value.$state === 'string') ||
  ('$item' in value && typeof value.$item === 'string') ||
  ('$index' in value && value.$index === true) ||
  ('$bindState' in value && typeof value.$bindState === 'string') ||
  ('$bindItem' in value && typeof value.$bindItem === 'string');

const resolvedAfterCond = (value: object): boolean =>
  ('$computed' in value && typeof value.$computed === 'string') ||
  ('$template' in value && typeof value.$template === 'string');

/**
 * prop の値の中で、json-render が描くときに評価する `$cond` のうち、条件の形が壊れているものの条件を返す。
 * json-render は、この条件を評価すると投げる。
 */
export const invalidConditions = (value: unknown): unknown[] => {
  if (Array.isArray(value)) {
    return value.flatMap(invalidConditions);
  }
  if (
    typeof value !== 'object' ||
    value === null ||
    resolvedBeforeCond(value)
  ) {
    return [];
  }
  if ('$cond' in value && '$then' in value && '$else' in value) {
    return [
      ...(isCondition(value.$cond) ? [] : [value.$cond]),
      ...invalidConditions(value.$then),
      ...invalidConditions(value.$else),
    ];
  }
  if (resolvedAfterCond(value)) {
    return [];
  }
  const entries: unknown[] = Object.values(value);
  return entries.flatMap(invalidConditions);
};

/**
 * spec を最初に描くときに描かれる要素を、描く順に、prop に書いた式を spec の state の初期値で解いた props で
 * 返す。初めは描かれない要素（visible が偽の要素とその子、初期値の配列が空の繰り返しの子）は返さない。
 * 繰り返しの子は、配列の要素ごとに 1 件ずつ返す。
 *
 * 形の壊れた visible は評価せず、見えるものとしてたどる。値に形の壊れた `$cond` の条件がある prop は、式を
 * 解かずに残す。どちらも検証が直させるので、その要素のほかの prop と子の値も、同じ検証で確かめられるようにする。
 *
 * 要素を 1 つたどるごとと、繰り返しで配列の要素を 1 つ見るごとに 1 と数え、limit を超えたらそこでたどるのを
 * 止める。そのときは overLimit に、いちばん多く数えた要素とその数を入れる。
 */
// 描かれるかどうかと式の値は、@json-render/react の ElementRenderer・RepeatChildren と同じ関数を同じ順で呼んで決める
export const firstRenderElements = (
  spec: Spec,
  limit: number,
): {
  elements: FirstRenderElement[];
  overLimit: { elementKey: string; steps: number } | undefined;
} => {
  const stateModel = spec.state ?? {};
  const elements: FirstRenderElement[] = [];
  const stepsByElement = new Map<string, number>();
  let steps = 0;
  let busiest = { elementKey: spec.root, steps: 0 };
  const take = (elementKey: string): boolean => {
    steps += 1;
    const count = (stepsByElement.get(elementKey) ?? 0) + 1;
    stepsByElement.set(elementKey, count);
    if (count > busiest.steps) {
      busiest = { elementKey, steps: count };
    }
    return steps <= limit;
  };

  const shapes = new Map<string, ElementShape>();
  const shapeOf = (elementKey: string, element: UIElement): ElementShape => {
    const known = shapes.get(elementKey);
    if (known !== undefined) {
      return known;
    }
    const shape: ElementShape = {
      visibleIsValid:
        element.visible === undefined || isCondition(element.visible),
      unresolved: Object.entries(element.props)
        .filter(
          ([, value]) =>
            isExpression(value) && invalidConditions(value).length > 0,
        )
        .map(([name]) => name),
    };
    shapes.set(elementKey, shape);
    return shape;
  };

  const visit = (
    elementKey: string,
    scope: RepeatScope | undefined,
    ancestors: ReadonlySet<string>,
  ): void => {
    const element = ownElement(spec, elementKey);
    if (
      element === undefined ||
      ancestors.has(elementKey) ||
      !take(elementKey)
    ) {
      return;
    }
    const shape = shapeOf(elementKey, element);
    const ctx: PropResolutionContext =
      scope === undefined
        ? { stateModel }
        : {
            stateModel,
            repeatItem: scope.item,
            repeatIndex: scope.index,
            repeatBasePath: scope.basePath,
          };
    const { container, itemFilter } = shape.visibleIsValid
      ? element.repeat !== undefined && scope === undefined
        ? splitRepeatVisibility(element.visible)
        : { container: element.visible, itemFilter: undefined }
      : { container: undefined, itemFilter: undefined };
    if (!evaluateVisibility(container, ctx)) {
      return;
    }
    elements.push({
      elementKey,
      type: element.type,
      props: Object.fromEntries(
        Object.entries(element.props).map(([name, value]) => [
          name,
          isExpression(value) && !shape.unresolved.includes(name)
            ? resolvePropValue(value, ctx)
            : value,
        ]),
      ),
      unresolved: shape.unresolved,
    });
    const children = childrenOf(element);
    const below = new Set(ancestors).add(elementKey);
    if (element.repeat === undefined) {
      for (const child of children) {
        visit(child, scope, below);
      }
      return;
    }
    const statePath = resolveRepeatStatePath(
      element.repeat.statePath,
      scope?.basePath,
    );
    if (statePath === undefined) {
      return;
    }
    const items = getByPath(stateModel, statePath);
    if (!Array.isArray(items)) {
      return;
    }
    const list: unknown[] = items;
    for (const [index, item] of list.entries()) {
      if (!take(elementKey)) {
        return;
      }
      if (
        evaluateVisibility(itemFilter, {
          stateModel,
          repeatItem: item,
          repeatIndex: index,
        })
      ) {
        const itemScope: RepeatScope = {
          item,
          index,
          basePath: resolveRepeatItemStatePath(statePath, index),
        };
        for (const child of children) {
          visit(child, itemScope, below);
        }
      }
    }
  };

  visit(spec.root, undefined, new Set());
  return { elements, overLimit: steps > limit ? busiest : undefined };
};
