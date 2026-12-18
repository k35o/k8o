import { safeFetch } from '@repo/helpers/url/safe-fetch';
import { describe, expect, it, vi } from 'vitest';

import { fetchFeedItems } from './feed-source.ts';

vi.mock('@repo/helpers/url/safe-fetch', () => ({
  safeFetch: vi.fn(),
}));

const feedResponse = (xml: string): Response =>
  ({
    ok: true,
    status: 200,
    statusText: 'OK',
    text: () => Promise.resolve(xml),
  }) as unknown as Response;

describe('fetchFeedItems', () => {
  describe('正常系', () => {
    it('取得したフィードの項目を title / link / publishedAt にして返す', async () => {
      vi.mocked(safeFetch).mockResolvedValue(
        feedResponse(
          [
            '<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>',
            '<item><title>記事</title><link>https://example.com/a</link>',
            '<pubDate>Tue, 10 Mar 2026 09:30:00 GMT</pubDate></item>',
            '</channel></rss>',
          ].join(''),
        ),
      );

      const items = await fetchFeedItems('https://example.com/feed');

      expect(items).toStrictEqual([
        {
          title: '記事',
          link: 'https://example.com/a',
          publishedAt: '2026-03-10T09:30:00.000Z',
        },
      ]);
    });

    it('応答しないフィードで関数の上限を食い潰さないよう、タイムアウトを付けて取得する', async () => {
      vi.mocked(safeFetch).mockResolvedValue(
        feedResponse(
          '<rss version="2.0"><channel><title>t</title></channel></rss>',
        ),
      );

      await fetchFeedItems('https://example.com/feed');

      expect(safeFetch).toHaveBeenCalledWith('https://example.com/feed', {
        signal: expect.any(AbortSignal),
      });
    });
  });

  describe('異常系', () => {
    it('HTTPエラーのレスポンスはthrowする', async () => {
      vi.mocked(safeFetch).mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        text: () => Promise.resolve(''),
      } as unknown as Response);

      await expect(fetchFeedItems('https://example.com/feed')).rejects.toThrow(
        'フィード取得失敗: 503',
      );
    });
  });
});
