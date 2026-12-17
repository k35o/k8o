import { access, rm } from 'node:fs/promises';

import { afterEach, describe, expect, it } from 'vitest';

import { reviewFilePath } from '../infrastructure/review-file';
import type { ReviewTarget } from './review';
import {
  answerReviewThread,
  confirmReviewThreads,
  openReviewThread,
  readReview,
  removeReviewThread,
} from './review-store';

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

describe('removeReviewThread', () => {
  describe('正常系', () => {
    it('最後のスレッドを消すと、記事のコメントのファイルも消す', async () => {
      const { threads } = await openReviewThread(SLUG, {
        target,
        text: '依頼',
      });

      await Promise.all(threads.map(({ id }) => removeReviewThread(SLUG, id)));

      await expect(access(reviewFilePath(SLUG))).rejects.toThrow(/ENOENT/u);
    });
  });
});

describe('confirmReviewThreads', () => {
  describe('正常系', () => {
    it('反映済みのスレッドだけをファイルから消し、反映待ちのスレッドは残す', async () => {
      const opened = await openReviewThread(SLUG, { target, text: '依頼1' });
      await Promise.all(
        opened.threads.map(({ id }) =>
          answerReviewThread(SLUG, {
            threadId: id,
            text: '直した',
            changes: [{ before: 'だ。', after: 'です。' }],
          }),
        ),
      );
      const { threads } = await openReviewThread(SLUG, {
        target,
        text: '依頼2',
      });

      await confirmReviewThreads(
        SLUG,
        threads.map(({ id }) => id),
      );

      expect(
        (await readReview(SLUG)).threads.map(
          ({ messages: [first] }) => first.text,
        ),
      ).toStrictEqual(['依頼2']);
    });
  });
});
