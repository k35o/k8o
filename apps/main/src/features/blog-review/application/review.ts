export const REVIEW_API_PATH = '/__blog-review';

/** 記事のコメントのファイルが変わったときに、dev サーバーが開いているページへ送る HMR の知らせ */
export const REVIEW_UPDATE_EVENT = 'k8o:blog-review-update';

export type ReviewTarget =
  | {
      kind: 'text';
      context: 'prose' | 'heading' | 'code';
      quote: string;
      prefix: string;
      suffix: string;
      heading: string | null;
    }
  | {
      kind: 'block';
      label: string;
      text: string;
      heading: string | null;
    };

/** Claude が直した1か所。直す前と直したあとの MDX の抜粋 */
export type ReviewChange = { before: string; after: string };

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

type Slot = { value: unknown; path: Path };

const refuse = (path: Path, reason: string): never => {
  throw new ReviewShapeError(`${JSON.stringify(path)} ${reason}`);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fieldOf = ({ value, path }: Slot, key: string): Slot => ({
  value: isRecord(value)
    ? value[key]
    : refuse(path, 'がオブジェクトではありません'),
  path: [...path, key],
});

const itemsOf = ({ value, path }: Slot): Slot[] =>
  Array.isArray(value)
    ? value.map((item: unknown, index) => ({
        value: item,
        path: [...path, index],
      }))
    : refuse(path, 'が配列ではありません');

const readString = (
  { value, path }: Slot,
  {
    min = 0,
    max = Number.POSITIVE_INFINITY,
  }: { min?: number; max?: number } = {},
): string => {
  if (typeof value !== 'string') {
    return refuse(path, 'が文字列ではありません');
  }
  if (value.length < min) {
    return refuse(path, `が ${min} 字より短いです`);
  }
  if (value.length > max) {
    return refuse(path, `が ${max} 字より長いです`);
  }
  return value;
};

const readOneOf = <const T extends string>(
  { value, path }: Slot,
  values: readonly T[],
): T =>
  values.find((candidate) => candidate === value) ??
  refuse(path, `が ${values.join('・')} のどれでもありません`);

const readMessageText = (text: Slot): string =>
  readString(text, { min: 1, max: 4000 });

const readHeading = (heading: Slot): string | null =>
  heading.value === null ? null : readString(heading, { max: 200 });

const readTarget = (target: Slot): ReviewTarget => {
  const kind = readOneOf(fieldOf(target, 'kind'), ['text', 'block']);
  switch (kind) {
    case 'text':
      return {
        kind,
        context: readOneOf(fieldOf(target, 'context'), [
          'prose',
          'heading',
          'code',
        ]),
        quote: readString(fieldOf(target, 'quote'), { min: 1, max: 5000 }),
        prefix: readString(fieldOf(target, 'prefix'), { max: 100 }),
        suffix: readString(fieldOf(target, 'suffix'), { max: 100 }),
        heading: readHeading(fieldOf(target, 'heading')),
      };
    case 'block':
      return {
        kind,
        label: readString(fieldOf(target, 'label'), { min: 1, max: 500 }),
        text: readString(fieldOf(target, 'text'), { max: 300 }),
        heading: readHeading(fieldOf(target, 'heading')),
      };
    default: {
      const unexpected: never = kind;
      throw new Error(`未対応の kind: ${JSON.stringify(unexpected)}`);
    }
  }
};

const readChanges = (changes: Slot): ReviewChange[] =>
  itemsOf(changes).map((change) => ({
    before: readString(fieldOf(change, 'before'), { max: 5000 }),
    after: readString(fieldOf(change, 'after'), { max: 5000 }),
  }));

const readCreatedAt = (createdAt: Slot): string => {
  const value = readString(createdAt);
  return !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString() === value
    ? value
    : refuse(createdAt.path, 'が toISOString() の書いた時刻ではありません');
};

const readMessage = (message: Slot): ReviewMessage => {
  const author = readOneOf(fieldOf(message, 'author'), ['owner', 'claude']);
  const text = readMessageText(fieldOf(message, 'text'));
  const createdAt = readCreatedAt(fieldOf(message, 'createdAt'));
  switch (author) {
    case 'owner':
      return { author, text, createdAt };
    case 'claude': {
      const changes = fieldOf(message, 'changes');
      return {
        author,
        text,
        createdAt,
        changes: changes.value === undefined ? [] : readChanges(changes),
      };
    }
    default: {
      const unexpected: never = author;
      throw new Error(`未対応の author: ${JSON.stringify(unexpected)}`);
    }
  }
};

const readThread = (thread: Slot): ReviewThread => {
  const messages = fieldOf(thread, 'messages');
  const [first, ...rest] = itemsOf(messages).map(readMessage);
  return {
    id: readString(fieldOf(thread, 'id'), { min: 1 }),
    target: readTarget(fieldOf(thread, 'target')),
    status: readOneOf(fieldOf(thread, 'status'), ['open', 'answered']),
    messages:
      first === undefined
        ? refuse(messages.path, 'に発言がありません')
        : [first, ...rest],
  };
};

export const parseReview = (value: unknown): Review => ({
  threads: itemsOf(fieldOf({ value, path: [] }, 'threads')).map(readThread),
});

export const parseReviewReply = (value: unknown): ReviewReply => {
  const reply: Slot = { value, path: [] };
  const { value: text, path } = fieldOf(reply, 'text');
  return {
    text: readMessageText({
      value: typeof text === 'string' ? text.trim() : text,
      path,
    }),
    changes: readChanges(fieldOf(reply, 'changes')),
  };
};

export const parseOpenInput = (
  value: unknown,
): { target: ReviewTarget; text: string } => {
  const input: Slot = { value, path: [] };
  return {
    target: readTarget(fieldOf(input, 'target')),
    text: readMessageText(fieldOf(input, 'text')),
  };
};

export const parseMessageInput = (value: unknown): { text: string } => ({
  text: readMessageText(fieldOf({ value, path: [] }, 'text')),
});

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
