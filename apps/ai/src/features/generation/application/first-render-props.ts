import {
  evaluateVisibility,
  getByPath,
  resolvePropValue,
  resolveRepeatItemStatePath,
  resolveRepeatStatePath,
  splitRepeatVisibility,
} from '@json-render/core';
import type { PropResolutionContext, Spec } from '@json-render/core';

type RepeatScope = { item: unknown; index: number; basePath: string };

type FirstRenderElement = {
  elementKey: string;
  type: string;
  props: Record<string, unknown>;
};

/**
 * prop の値が、json-render が描くときに値へ置き換える式（`{ "$state": "/x" }` や `{ "$bindState": "/x" }`）か。
 */
export const isExpression = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.keys(value).some((key) => key.startsWith('$'));

/**
 * spec を最初に描くときに描かれる要素を、prop に書いた式を spec の state の初期値で解いた props で返す。
 * 初めは描かれない要素（visible が偽の要素とその子、初期値の配列が空の繰り返しの子）は返さない。
 * 繰り返しの子は、配列の要素ごとに 1 件ずつ返す。
 */
// 描かれるかどうかと式の値は、@json-render/react の ElementRenderer・RepeatChildren と同じ関数を同じ順で呼んで決める
export const firstRenderElements = (spec: Spec): FirstRenderElement[] => {
  const stateModel = spec.state ?? {};

  const visit = (
    elementKey: string,
    scope: RepeatScope | undefined,
    ancestors: ReadonlySet<string>,
  ): FirstRenderElement[] => {
    const element = spec.elements[elementKey];
    if (element === undefined || ancestors.has(elementKey)) {
      return [];
    }
    const ctx: PropResolutionContext =
      scope === undefined
        ? { stateModel }
        : {
            stateModel,
            repeatItem: scope.item,
            repeatIndex: scope.index,
            repeatBasePath: scope.basePath,
          };
    const { container, itemFilter } =
      element.repeat !== undefined && scope === undefined
        ? splitRepeatVisibility(element.visible)
        : { container: element.visible, itemFilter: undefined };
    if (!evaluateVisibility(container, ctx)) {
      return [];
    }
    const own: FirstRenderElement = {
      elementKey,
      type: element.type,
      props: Object.fromEntries(
        Object.entries(element.props).map(([name, value]) => [
          name,
          isExpression(value) ? resolvePropValue(value, ctx) : value,
        ]),
      ),
    };
    const children = element.children ?? [];
    const below = new Set(ancestors).add(elementKey);
    if (element.repeat === undefined) {
      return [own, ...children.flatMap((child) => visit(child, scope, below))];
    }
    const statePath = resolveRepeatStatePath(
      element.repeat.statePath,
      scope?.basePath,
    );
    if (statePath === undefined) {
      return [own];
    }
    const items = getByPath(stateModel, statePath);
    if (!Array.isArray(items)) {
      return [own];
    }
    return [
      own,
      ...items.flatMap((item: unknown, index) =>
        evaluateVisibility(itemFilter, {
          stateModel,
          repeatItem: item,
          repeatIndex: index,
        })
          ? children.flatMap((child) =>
              visit(
                child,
                {
                  item,
                  index,
                  basePath: resolveRepeatItemStatePath(statePath, index),
                },
                below,
              ),
            )
          : [],
      ),
    ];
  };

  return visit(spec.root, undefined, new Set());
};
