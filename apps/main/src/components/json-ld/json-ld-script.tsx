'use client';

import { useState, useSyncExternalStore } from 'react';
import type { FC } from 'react';

const subscribe = (): (() => void) => () => {};

// 検索エンジンは JSON-LD を HTML から読む。ブラウザで script を作ると、React は script の要素を innerHTML で
// 作り、中身も innerHTML で書くので、どちらも Trusted Types の sink を通る。HTML にあった script を hydrate
// するときだけ描き、遷移で初めて描くときは描かない。hydrate のあと useSyncExternalStore はブラウザの値で
// 描き直すので、初めの描画で決めた値を state に持つ
export const JsonLdScript: FC<{ json: string }> = ({ json }) => {
  const isHydrating = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  // oxlint-disable-next-line react/hook-use-state -- 初めの描画で決めた値を持ち続けるので setter は不要
  const [fromHtml] = useState(isHydrating);

  return fromHtml ? <script type="application/ld+json">{json}</script> : null;
};
