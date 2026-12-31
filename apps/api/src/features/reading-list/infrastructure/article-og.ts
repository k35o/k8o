import { fetchOgMetadata } from '@repo/og/fetch-og-metadata';

type ArticleOg = { imageUrl: string | null; description: string | null };

export const fetchArticleOg = async (url: string): Promise<ArticleOg> => {
  const og = await fetchOgMetadata(url);
  return {
    imageUrl: og.imageUrl ?? null,
    description: og.description ?? null,
  };
};
