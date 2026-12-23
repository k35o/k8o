// デッキの公開時刻を過ぎた slug だけを返す。時刻が無ければいつでも公開。
// 読めない時刻を公開前として扱うと、書き間違えたデッキが黙って出ないままになるので投げる
export const publishedDeckSlug = (
  talk: { slug: string | null; deckPublishedAt: string | null },
  now: Temporal.Instant,
): string | null => {
  if (talk.slug === null || talk.deckPublishedAt === null) {
    return talk.slug;
  }
  let publishedAt: Temporal.Instant;
  try {
    publishedAt = Temporal.Instant.from(talk.deckPublishedAt);
  } catch (error) {
    throw new TypeError(
      `トーク "${talk.slug}" の deck_published_at を、オフセット付きの時刻として読めない: ${talk.deckPublishedAt}`,
      { cause: error },
    );
  }
  return Temporal.Instant.compare(publishedAt, now) <= 0 ? talk.slug : null;
};
