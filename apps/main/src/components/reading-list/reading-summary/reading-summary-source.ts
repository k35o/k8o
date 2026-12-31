import { defineResource } from '@k8ordo/effects';

import { publicApi, readOrNull } from '@/shared/api/public-api';

// 一覧の全記事の要約を、初めに読まれたときに 1 回で読む。読めなかった結果も覚え、行を描くたびに
// 読み直さない
export const readingSummaries = defineResource({
  load: async (_key: 'all'): Promise<ReadonlyMap<number, string> | null> => {
    const body = await readOrNull(
      publicApi.public['reading-list'].summaries.$get(),
    );
    return (
      body && new Map(body.summaries.map(({ id, summary }) => [id, summary]))
    );
  },
});
