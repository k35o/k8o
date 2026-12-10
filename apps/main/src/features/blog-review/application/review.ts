import * as z from 'zod/mini';

export const REVIEW_API_PATH = '/__blog-review';

const textOf = (max: number): z.ZodMiniString =>
  z.string().check(z.minLength(1), z.maxLength(max));

const headingSchema = z.nullable(z.string().check(z.maxLength(200)));

export const reviewTargetSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('text'),
    context: z.enum(['prose', 'heading', 'code']),
    quote: textOf(5000),
    prefix: z.string().check(z.maxLength(100)),
    suffix: z.string().check(z.maxLength(100)),
    heading: headingSchema,
  }),
  z.object({
    kind: z.literal('block'),
    label: textOf(500),
    text: z.string().check(z.maxLength(300)),
    heading: headingSchema,
  }),
]);

export type ReviewTarget = z.infer<typeof reviewTargetSchema>;

export const reviewMessageTextSchema = textOf(4000);

const messageSchema = z.object({
  author: z.enum(['owner', 'claude']),
  text: reviewMessageTextSchema,
  createdAt: z.iso.datetime(),
});

type ReviewMessage = z.infer<typeof messageSchema>;

const threadSchema = z.object({
  id: z.string().check(z.minLength(1)),
  target: reviewTargetSchema,
  status: z.enum(['open', 'answered']),
  messages: z.tuple([messageSchema], messageSchema),
});

export type ReviewThread = z.infer<typeof threadSchema>;

const reviewSchema = z.object({ threads: z.array(threadSchema) });

export type Review = z.infer<typeof reviewSchema>;

export const parseReview = (value: unknown): Review =>
  z.parse(reviewSchema, value);

export class ReviewError extends Error {
  readonly reason: 'not-found' | 'not-open';

  constructor(reason: 'not-found' | 'not-open', threadId: string) {
    super(
      reason === 'not-found'
        ? `スレッドがありません: ${threadId}`
        : `スレッドは反映待ちではありません: ${threadId}`,
    );
    this.name = 'ReviewError';
    this.reason = reason;
  }
}

const messageOf = (
  author: ReviewMessage['author'],
  text: string,
  now: Date,
): ReviewMessage => ({ author, text, createdAt: now.toISOString() });

const updateThread = (
  review: Review,
  threadId: string,
  update: (thread: ReviewThread) => ReviewThread,
): Review => {
  if (!review.threads.some(({ id }) => id === threadId)) {
    throw new ReviewError('not-found', threadId);
  }
  return {
    threads: review.threads.map((thread) =>
      thread.id === threadId ? update(thread) : thread,
    ),
  };
};

export const openThread = (
  review: Review,
  {
    id,
    target,
    text,
    now,
  }: { id: string; target: ReviewTarget; text: string; now: Date },
): Review => ({
  threads: [
    ...review.threads,
    { id, target, status: 'open', messages: [messageOf('owner', text, now)] },
  ],
});

type MessageInput = { threadId: string; text: string; now: Date };

export const addOwnerMessage = (
  review: Review,
  { threadId, text, now }: MessageInput,
): Review =>
  updateThread(review, threadId, (thread) => ({
    ...thread,
    status: 'open',
    messages: [...thread.messages, messageOf('owner', text, now)],
  }));

export const answerThread = (
  review: Review,
  { threadId, text, now }: MessageInput,
): Review =>
  updateThread(review, threadId, (thread) => {
    if (thread.status !== 'open') {
      throw new ReviewError('not-open', threadId);
    }
    return {
      ...thread,
      status: 'answered',
      messages: [...thread.messages, messageOf('claude', text, now)],
    };
  });

export const removeThread = (review: Review, threadId: string): Review => {
  if (!review.threads.some(({ id }) => id === threadId)) {
    throw new ReviewError('not-found', threadId);
  }
  return { threads: review.threads.filter(({ id }) => id !== threadId) };
};
