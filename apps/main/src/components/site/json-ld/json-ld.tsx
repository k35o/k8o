import type { FC } from 'react';

import { serializeJsonLd } from '@/shared/site/json-ld';
import type { JsonLdObject } from '@/shared/site/json-ld';

import { ErrorBoundary } from '../error-boundary/error-boundary';
import { JsonLdScript } from './json-ld-script';

export const JsonLd: FC<{ data: JsonLdObject }> = ({ data }) => {
  const json = serializeJsonLd(data);
  // router は同じ route の別の値へ移るとき、props だけを替えて描き直す。中身を書き換えると innerHTML を
  // 通るので、値ごとに作り直し、遷移で初めて描いたものとして扱わせる
  return (
    <ErrorBoundary>
      <JsonLdScript json={json} key={json} />
    </ErrorBoundary>
  );
};
