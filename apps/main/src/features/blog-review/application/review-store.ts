import { randomUUID } from 'node:crypto';

import {
  readReviewFile,
  removeReviewFile,
  withReviewLock,
  writeReviewFile,
} from '../infrastructure/review-file.ts';
import {
  addOwnerMessage,
  answerThread,
  confirmThreads,
  openThread,
  parseReview,
  removeThread,
} from './review.ts';
import type { Review, ReviewReply, ReviewTarget } from './review.ts';

export { isReviewFile } from '../infrastructure/review-file.ts';

export const readReview = async (slug: string): Promise<Review> => {
  const value = await readReviewFile(slug);
  return value === null ? { threads: [] } : parseReview(value);
};

const updateReview = async (
  slug: string,
  update: (review: Review) => Review,
): Promise<Review> =>
  withReviewLock(slug, async () => {
    const review = update(await readReview(slug));
    await (review.threads.length === 0
      ? removeReviewFile(slug)
      : writeReviewFile(slug, review));
    return review;
  });

export const openReviewThread = (
  slug: string,
  { target, text }: { target: ReviewTarget; text: string },
): Promise<Review> =>
  updateReview(slug, (review) =>
    openThread(review, { id: randomUUID(), target, text, now: new Date() }),
  );

type MessageInput = { threadId: string; text: string };

export const addReviewMessage = (
  slug: string,
  { threadId, text }: MessageInput,
): Promise<Review> =>
  updateReview(slug, (review) =>
    addOwnerMessage(review, { threadId, text, now: new Date() }),
  );

export const answerReviewThread = (
  slug: string,
  { threadId, text, changes }: MessageInput & ReviewReply,
): Promise<Review> =>
  updateReview(slug, (review) =>
    answerThread(review, { threadId, text, changes, now: new Date() }),
  );

export const removeReviewThread = (
  slug: string,
  threadId: string,
): Promise<Review> =>
  updateReview(slug, (review) => removeThread(review, threadId));

export const confirmReviewThreads = (
  slug: string,
  threadIds: readonly string[],
): Promise<Review> =>
  updateReview(slug, (review) => confirmThreads(review, threadIds));
