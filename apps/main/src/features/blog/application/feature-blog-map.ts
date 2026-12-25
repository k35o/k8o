import type { Blog } from './blogs';

export type BlogLink = {
  slug: string;
  title: string;
};

// 同じ featureId を複数の記事が持つときは、まとめ記事より個別の記事へ案内したいので、
// featureId の少ない記事を使う。同じ数なら、一覧の並び（新しい順）で先の記事を使う
export function buildFeatureBlogMap(
  blogs: readonly Blog[],
): Record<string, BlogLink> {
  const map = new Map<string, Blog>();
  for (const blog of blogs) {
    for (const featureId of blog.featureIds) {
      const existing = map.get(featureId);
      if (existing?.featureIds.length === blog.featureIds.length) {
        console.warn(
          `featureId "${featureId}" が複数の記事で指定されています: ${existing.slug}, ${blog.slug}（${existing.slug} を使用）`,
        );
        continue;
      }
      if (existing && existing.featureIds.length < blog.featureIds.length) {
        continue;
      }
      map.set(featureId, blog);
    }
  }
  return Object.fromEntries(
    Array.from(map, ([featureId, { slug, title }]) => [
      featureId,
      { slug, title },
    ]),
  );
}
