import { defineResource } from '@k8ordo/effects';
import type { InferResponseType } from 'hono/client';

import { publicApi, readOrNull } from '@/shared/api/public-api';

export type BaselineChange = InferResponseType<
  (typeof publicApi)['public']['browser-support']['recent-changes']['$get'],
  200
>['recentChanges'][number];

// 文書の中では読んだ結果を覚え、ホームへ戻ったときに待たずに描く。読めなかった結果も覚え、
// 文書を読み直すまでカードを出さない
export const baselineChanges = defineResource({
  load: async (_key: 'all'): Promise<BaselineChange[] | null> => {
    const body = await readOrNull(
      publicApi.public['browser-support']['recent-changes'].$get(),
    );
    return body?.recentChanges ?? null;
  },
});
