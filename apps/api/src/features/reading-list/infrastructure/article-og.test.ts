import { fetchOgMetadata } from '@repo/og/fetch-og-metadata';
import { describe, expect, it, vi } from 'vitest';

import { fetchArticleOg } from './article-og.ts';

vi.mock('@repo/og/fetch-og-metadata', () => ({
  fetchOgMetadata: vi.fn(),
}));

describe('fetchArticleOg', () => {
  describe('正常系', () => {
    it('ページの OGP の画像と説明を返す', async () => {
      vi.mocked(fetchOgMetadata).mockResolvedValue({
        title: 'OGタイトル',
        description: 'OGの説明',
        imageUrl: 'https://web.dev/og.png',
      });

      await expect(
        fetchArticleOg('https://web.dev/blog/new-article'),
      ).resolves.toStrictEqual({
        imageUrl: 'https://web.dev/og.png',
        description: 'OGの説明',
      });
      expect(fetchOgMetadata).toHaveBeenCalledWith(
        'https://web.dev/blog/new-article',
      );
    });
  });

  describe('エッジケース', () => {
    it('OGP を取得できなければ、画像も説明も null にする', async () => {
      vi.mocked(fetchOgMetadata).mockResolvedValue({
        title: undefined,
        description: undefined,
        imageUrl: undefined,
      });

      await expect(
        fetchArticleOg('https://web.dev/blog/new-article'),
      ).resolves.toStrictEqual({ imageUrl: null, description: null });
    });
  });
});
