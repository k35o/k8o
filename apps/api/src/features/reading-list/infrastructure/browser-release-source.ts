import { field } from '@k8ordo/field';
import { parse } from '@k8ordo/field/standard';

import { fetchFeedText } from './feed-source.ts';
import type { FeedItem } from './feed-source.ts';

// @mdn/browser-compat-data の browsers/<ブラウザ>.json。版ごとに公開日とリリースノートの URL を持つ
const browsersField = field.object({
  browsers: field.record(
    field.object({
      name: field.string(),
      releases: field.record(
        field.object({
          status: field.string(),
          release_date: field.optional(field.string()),
          release_notes: field.optional(field.string()),
        }),
      ),
    }),
  ),
});

// 出荷済みの版。beta・nightly・planned はまだ出ておらず、esr は同じ版の別の配り方
const SHIPPED_STATUSES = new Set(['current', 'retired']);

// ブラウザの版の一覧を、版ごとの 1 件（題は「Chrome 158」、リンクはリリースノート）にする。
// 公開日かリリースノートの無い版は出さない
export async function fetchBrowserReleaseItems(
  url: string,
): Promise<FeedItem[]> {
  const parsed = parse(
    browsersField,
    JSON.parse(await fetchFeedText(url, '版の一覧の取得失敗')),
  );
  if (!parsed.success) {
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
