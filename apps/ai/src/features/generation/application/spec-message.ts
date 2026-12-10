import type { Spec } from '@json-render/core';

import type { UISpec } from './json-render-catalog';

// UISpec の state は `... | undefined` を含み、exactOptionalPropertyTypes 下では
// そのまま Spec に代入できない。undefined の state キーを落として揃える。
export const toSpec = (spec: UISpec): Spec => {
  const { state, ...rest } = spec;
  return state === undefined ? rest : { ...rest, state };
};
