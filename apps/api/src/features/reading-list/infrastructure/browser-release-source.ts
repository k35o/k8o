import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import { safeFetch } from '@repo/safe-fetch';

import type { FeedItem } from './feed-source.ts';

const TIMEOUT_MS = 10_000;

// @mdn/browser-compat-data の browsers/<ブラウザ>.json。版ごとに公開日とリリースノートの URL を持つ
const browsersSchema = toStandardSchema(
  field.object({
    browsers: field.present(
      field.record(
        field.object({
          name: field.present(field.string()),
          releases: field.present(
            field.record(
              field.object({
                status: field.present(field.string()),
                release_date: field.optional(field.string()),
                release_notes: field.optional(field.string()),
              }),
            ),
          ),
        }),
      ),
    ),
  }),
);

// 出荷済みの版。beta・nightly・planned はまだ出ておらず、esr は同じ版の別の配り方
const SHIPPED_STATUSES = new Set(['current', 'retired']);

// ブラウザの版の一覧を、版ごとの 1 件（題は「Chrome 158」、リンクはリリースノート）にする。
// 公開日かリリースノートの無い版は出さない
export async function fetchBrowserReleaseItems(
  url: string,
): Promise<FeedItem[]> {
  // SSRF 対策: 公開 https URL のみ許可し、リダイレクト先も都度検証する
  const response = await safeFetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(
      `版の一覧の取得失敗: ${response.status} ${response.statusText}`,
    );
  }
  const parsed = browsersSchema['~standard'].validate(await response.json());
  if (parsed.issues !== undefined) {
    throw new Error('版の一覧の応答の形が変わった', { cause: parsed.issues });
  }
  return Object.values(parsed.value.browsers).flatMap(({ name, releases }) =>
    Object.entries(releases).flatMap(([version, release]) =>
      SHIPPED_STATUSES.has(release.status) &&
      release.release_date !== undefined &&
      release.release_notes !== undefined
        ? [
            {
              title: `${name} ${version}`,
              link: release.release_notes,
              publishedAt: release.release_date,
            },
          ]
        : [],
    ),
  );
}
