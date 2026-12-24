import { field } from '@k8ordo/field';
import type { ValueOf } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import type { StandardSchema } from '@k8ordo/field/standard';

export const REVIEW_API_PATH = '/__blog-review';

/** 記事のコメントのファイルが変わったときに、dev サーバーが開いているページへ送る HMR の知らせ */
export const REVIEW_UPDATE_EVENT = 'k8o:blog-review-update';

const textField = field.string({ required: true, maxLength: 4000 });

const headingField = field.nullable(field.string({ maxLength: 200 }));

const targetField = field.union('kind', {
  text: field.object({
    context: field.enum(['prose', 'heading', 'code'], { required: true }),
    quote: field.string({ required: true, maxLength: 5000 }),
    prefix: field.present(field.string({ maxLength: 100 })),
    suffix: field.present(field.string({ maxLength: 100 })),
    heading: headingField,
  }),
  block: field.object({
    label: field.string({ required: true, maxLength: 500 }),
    text: field.present(field.string({ maxLength: 300 })),
    heading: headingField,
  }),
});

const changeField = field.object({
  before: field.present(field.string({ maxLength: 5000 })),
  after: field.present(field.string({ maxLength: 5000 })),
});

const messageField = field.union('author', {
  owner: field.object({
    text: textField,
    createdAt: field.string({ required: true }),
  }),
  claude: field.object({
    text: textField,
    createdAt: field.string({ required: true }),
    changes: field.optional(field.list(changeField)),
  }),
});

const threadField = field.object({
  id: field.string({ required: true }),
  target: targetField,
  status: field.enum(['open', 'answered'], { required: true }),
  messages: field.present(field.list(messageField)),
});

const reviewSchema = toStandardSchema(
  field.object({ threads: field.present(field.list(threadField)) }),
);

const replySchema = toStandardSchema(
  field.object({
    text: field.present(field.string()),
    changes: field.present(field.list(changeField)),
  }),
);

const openInputSchema = toStandardSchema(
  field.object({ target: targetField, text: textField }),
);

const messageInputSchema = toStandardSchema(field.object({ text: textField }));

export type ReviewTarget = ValueOf<typeof targetField>;

/** Claude が直した1か所。直す前と直したあとの MDX の抜粋 */
export type ReviewChange = ValueOf<typeof changeField>;

type OwnerMessage = { author: 'owner'; text: string; createdAt: string };

type ClaudeMessage = {
  author: 'claude';
  text: string;
  createdAt: string;
  changes: ReviewChange[];
};

type ReviewMessage = OwnerMessage | ClaudeMessage;

export type ReviewReply = { text: string; changes: ReviewChange[] };

export type ReviewThread = {
  id: string;
  target: ReviewTarget;
  status: 'open' | 'answered';
  messages: [ReviewMessage, ...ReviewMessage[]];
};

export type Review = { threads: ReviewThread[] };

export class ReviewShapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReviewShapeError';
  }
}

type Path = ReadonlyArray<string | number>;

const refuse = (path: Path, reason: string): never => {
  throw new ReviewShapeError(`${JSON.stringify(path)} ${reason}`);
};

const readShape = <Value>(
  schema: StandardSchema<unknown, Value>,
  value: unknown,
): Value => {
  const shape = schema['~standard'].validate(value);
  if (shape.issues === undefined) {
    return shape.value;
  }
  throw new ReviewShapeError(
    shape.issues
      .map(({ path, message }) => `${JSON.stringify(path)} ${message}`)
      .join('、'),
  );
};

const isIsoTime = (value: string): boolean =>
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value;

const readMessage = (
  message: ValueOf<typeof messageField>,
  path: Path,
): ReviewMessage => {
  if (!isIsoTime(message.createdAt)) {
    return refuse(
      [...path, 'createdAt'],
      'が toISOString() の書いた時刻ではありません',
    );
  }
  return message.author === 'claude'
    ? { ...message, changes: message.changes ?? [] }
    : message;
};

const readThread = (
  { id, target, status, messages }: ValueOf<typeof threadField>,
  index: number,
): ReviewThread => {
  const path = ['threads', index, 'messages'];
  const [first, ...rest] = messages.map((message, at) =>
    readMessage(message, [...path, at]),
  );
  return {
    id,
    target,
    status,
    messages:
      first === undefined
        ? refuse(path, 'に発言がありません')
        : [first, ...rest],
  };
};

export const parseReview = (value: unknown): Review => ({
  threads: readShape(reviewSchema, value).threads.map(readThread),
});

export const parseMessageInput = (value: unknown): { text: string } =>
  readShape(messageInputSchema, value);

export const parseOpenInput = (
  value: unknown,
): { target: ReviewTarget; text: string } => readShape(openInputSchema, value);

export const parseReviewReply = (value: unknown): ReviewReply => {
  const { text, changes } = readShape(replySchema, value);
  return { ...parseMessageInput({ text: text.trim() }), changes };
};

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
