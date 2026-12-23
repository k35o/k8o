import { memoizeInBuild } from '@/shared/cache/memoize-in-build';

export type PublishedVersion = {
  version: string;
  publishedAt: string;
};

const TIMEOUT_MS = 10_000;

const isTimeEntry = (entry: [string, unknown]): entry is [string, string] =>
  typeof entry[1] === 'string';

const timeEntriesOf = (packument: unknown): Array<[string, string]> | null => {
  const time =
    typeof packument === 'object' && packument !== null && 'time' in packument
      ? packument.time
      : null;
  if (typeof time !== 'object' || time === null || Array.isArray(time)) {
    return null;
  }
  const entries = Object.entries(time);
  return entries.every(isTimeEntry) ? entries : null;
};

// npm のレジストリが持つ、パッケージの版ごとの公開の時刻。ホームの Activity と Artifacts が同じパッケージを読む
export const fetchPublishedVersions = memoizeInBuild(
  async (packageName: string): Promise<PublishedVersion[]> => {
    const response = await fetch(
      `https://registry.npmjs.org/${encodeURIComponent(packageName)}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!response.ok) {
      throw new Error(
        `npm のレジストリが ${packageName} に ${response.status} を返しました`,
      );
    }
    const time = timeEntriesOf(await response.json());
    if (time === null) {
      throw new Error(
        `npm のレジストリが ${packageName} の版ごとの公開の時刻を返しませんでした`,
      );
    }
    return time.flatMap(([version, publishedAt]) =>
      // time は版のほかに、パッケージの作成と更新の時刻も同じ表に持つ
      version === 'created' || version === 'modified'
        ? []
        : [{ version, publishedAt }],
    );
  },
);
