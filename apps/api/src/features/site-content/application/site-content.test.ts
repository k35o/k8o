import { db } from '@repo/database';
import { describe, expect, it } from 'vitest';

import { getTalks } from './site-content.ts';

const NOW = Temporal.Instant.from('2026-11-26T00:00:00.000Z');

const insertTalkOn = async (blog: {
  slug: string;
  published: boolean;
}): Promise<void> => {
  await db.insert(db._schema.blogs).values({ id: 7, ...blog });
  await db.insert(db._schema.talks).values({
    title: 'トーク',
    slug: 'talk',
    eventUrl: 'https://example.com/event',
    eventName: 'イベント',
    eventDate: '2026-11-21',
    blogId: 7,
  });
};

describe('getTalks', () => {
  describe('正常系', () => {
    it('公開済みの記事を解説に持つトークは、その記事の id と slug を返す', async () => {
      await insertTalkOn({ slug: 'media-pseudos', published: true });

      const talks = await getTalks(NOW);

      expect(talks.map(({ blog }) => blog)).toStrictEqual([
        { id: 7, slug: 'media-pseudos' },
      ]);
    });
  });

  describe('エッジケース', () => {
    it('下書きの記事を解説に持つトークは、記事を持たないものとして返す', async () => {
      await insertTalkOn({ slug: 'draft', published: false });

      const talks = await getTalks(NOW);

      expect(talks.map(({ blog }) => blog)).toStrictEqual([null]);
    });
  });
});
