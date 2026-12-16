import { rm } from 'node:fs/promises';

import { afterEach, describe, expect, it } from 'vitest';

import { reviewFilePath } from '../infrastructure/review-file';
import type { ReviewTarget } from './review';
import { openReviewThread, readReview } from './review-store';

const SLUG = 'review-store-test';

const target: ReviewTarget = {
  kind: 'text',
  context: 'prose',
  quote: '可逆圧縮のアルゴリズム',
  prefix: 'Metaが開発した',
  suffix: 'です。',
  heading: 'はじめに',
};

afterEach(async () => {
  await rm(reviewFilePath(SLUG), { force: true });
});

describe('openReviewThread', () => {
  describe('正常系', () => {
    it('同じ記事に同時に開いても、どのスレッドも失わない', async () => {
      await Promise.all(
        ['依頼1', '依頼2', '依頼3', '依頼4', '依頼5'].map((text) =>
          openReviewThread(SLUG, { target, text }),
        ),
      );

      const { threads } = await readReview(SLUG);
      expect(
        threads.map(({ messages: [first] }) => first.text).toSorted(),
      ).toStrictEqual(['依頼1', '依頼2', '依頼3', '依頼4', '依頼5']);
    });
  });
});
