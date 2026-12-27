import { publicApi, readOrNull } from '@/shared/api/public-api';

let pending: Promise<ReadonlyMap<number, string> | null> | undefined;

// 一覧の全記事の要約を、初めに読まれたときに 1 回で読む。読めなかった結果も覚え、行を描くたびに
// 読み直さない
export const loadReadingSummaries = (): Promise<ReadonlyMap<
  number,
  string
> | null> => {
  pending ??= readOrNull(
    publicApi.public['reading-list'].summaries.$get(),
  ).then(
    (body) =>
      body && new Map(body.summaries.map(({ id, summary }) => [id, summary])),
  );
  return pending;
};

export const resetReadingSummaries = (): void => {
  pending = undefined;
};
