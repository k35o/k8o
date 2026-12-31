import { defineResource } from '@k8ordo/effects';
import type { InferResponseType } from 'hono/client';

import { publicApi, readOrNull } from '@/shared/api/public-api';

export type ReadingDay = NonNullable<
  InferResponseType<
    (typeof publicApi)['public']['reading-list']['latest']['$get'],
    200
  >['day']
>;

// 文書の中では読んだ結果を覚え、ホームへ戻ったときに待たずに描く。読めなかった結果も覚え、
// 文書を読み直すまでカードを出さない
export const latestReadingDay = defineResource({
  load: async (_key: 'all'): Promise<ReadingDay | null> => {
    const body = await readOrNull(
      publicApi.public['reading-list'].latest.$get(),
    );
    return body?.day ?? null;
  },
});
