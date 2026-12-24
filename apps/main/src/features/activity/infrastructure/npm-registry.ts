import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';

import { memoizeInBuild } from '@/shared/cache/memoize-in-build';

export type PublishedVersion = {
  version: string;
  publishedAt: string;
};

const TIMEOUT_MS = 10_000;

// field.record は表の欠けと null を空の表として通すので、optional にして、表が無い応答を見分ける
const packumentSchema = toStandardSchema(
  field.object({ time: field.optional(field.record(field.string())) }),
);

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
    const packument = packumentSchema['~standard'].validate(
      await response.json(),
    );
    if (packument.issues !== undefined || packument.value.time === undefined) {
      throw new Error(
        `npm のレジストリが ${packageName} の版ごとの公開の時刻を返しませんでした`,
      );
    }
    return Object.entries(packument.value.time).flatMap(
      ([version, publishedAt]) =>
        // time は版のほかに、パッケージの作成と更新の時刻も同じ表に持つ
        version === 'created' || version === 'modified'
          ? []
          : [{ version, publishedAt }],
    );
  },
);
