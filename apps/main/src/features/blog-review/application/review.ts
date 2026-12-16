import * as z from 'zod/mini';

export const REVIEW_API_PATH = '/__blog-review';

/** 記事のコメントのファイルが変わったときに、dev サーバーが開いているページへ送る HMR の知らせ */
export const REVIEW_UPDATE_EVENT = 'k8o:blog-review-update';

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

const changeSchema = z.object({
  before: z.string().check(z.maxLength(5000)),
  after: z.string().check(z.maxLength(5000)),
});

/** Claude が直した1か所。直す前と直したあとの MDX の抜粋 */
export type ReviewChange = z.infer<typeof changeSchema>;

const ownerMessageSchema = z.object({
  author: z.literal('owner'),
  text: reviewMessageTextSchema,
  createdAt: z.iso.datetime(),
});

const claudeMessageSchema = z.object({
  author: z.literal('claude'),
  text: reviewMessageTextSchema,
  createdAt: z.iso.datetime(),
  changes: z._default(z.array(changeSchema), []),
});

const messageSchema = z.discriminatedUnion('author', [
  ownerMessageSchema,
  claudeMessageSchema,
]);

type OwnerMessage = z.infer<typeof ownerMessageSchema>;
type ClaudeMessage = z.infer<typeof claudeMessageSchema>;

const replySchema = z.object({
  text: z.string().check(z.trim(), z.minLength(1), z.maxLength(4000)),
  changes: z.array(changeSchema),
});

export type ReviewReply = z.infer<typeof replySchema>;

export const parseReviewReply = (value: unknown): ReviewReply =>
  z.parse(replySchema, value);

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

const ownerMessageOf = (text: string, now: Date): OwnerMessage => ({
  author: 'owner',
  text,
  createdAt: now.toISOString(),
});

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
    { id, target, status: 'open', messages: [ownerMessageOf(text, now)] },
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
    messages: [...thread.messages, ownerMessageOf(text, now)],
  }));

export const answerThread = (
  review: Review,
  { threadId, text, changes, now }: MessageInput & ReviewReply,
): Review =>
  updateThread(review, threadId, (thread) => {
    if (thread.status !== 'open') {
      throw new ReviewError('not-open', threadId);
    }
    return {
      ...thread,
      status: 'answered',
      messages: [
        ...thread.messages,
        {
          author: 'claude',
          text,
          createdAt: now.toISOString(),
          changes,
        } satisfies ClaudeMessage,
      ],
    };
  });

export const removeThread = (review: Review, threadId: string): Review => {
  if (!review.threads.some(({ id }) => id === threadId)) {
    throw new ReviewError('not-found', threadId);
  }
  return { threads: review.threads.filter(({ id }) => id !== threadId) };
};

/** 反映済みを見届けたスレッドを消す。ほかのタブで先に消えたスレッドと、追記で反映待ちに戻ったスレッドは残す */
export const confirmThreads = (
  review: Review,
  threadIds: readonly string[],
): Review => ({
  threads: review.threads.filter(
    ({ id, status }) => status !== 'answered' || !threadIds.includes(id),
  ),
});

/** スレッドの Claude の返事が直した所を、古い順に */
export const changesOf = (thread: ReviewThread): ReviewChange[] =>
  thread.messages.flatMap((message) =>
    message.author === 'claude' ? message.changes : [],
  );
