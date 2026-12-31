import { describe, expect, it } from 'vitest';

import { serializeJsonLd } from '@/shared/site/json-ld';

import { talkEventsJsonLd } from './json-ld';

describe('talkEventsJsonLd', () => {
  const talk = {
    title: 'サンプルトーク',
    eventName: 'サンプルカンファレンス',
    eventUrl: 'https://example.com/talks/1',
    eventDate: '2025-05-24',
    eventLocation: '東京',
  };

  describe('正常系', () => {
    it('トークの一覧からItemListスキーマを返すべき', () => {
      expect(talkEventsJsonLd([talk])).toMatchObject({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            item: {
              '@type': 'Event',
              name: 'サンプルトーク',
              startDate: '2025-05-24',
              location: { '@type': 'Place', name: '東京' },
            },
          },
        ],
      });
    });
  });

  describe('エッジケース', () => {
    it('開催場所がnullの場合はlocationを出力に含めないべき', () => {
      const jsonLd = talkEventsJsonLd([{ ...talk, eventLocation: null }]);
      expect(serializeJsonLd(jsonLd)).not.toContain('location');
    });
  });
});
