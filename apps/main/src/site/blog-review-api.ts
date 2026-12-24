import type { IncomingMessage, ServerResponse } from 'node:http';

import { field } from '@k8ordo/field';
import { toStandardSchema } from '@k8ordo/field/standard';
import type { Plugin } from 'vite';

import {
  addReviewMessage,
  confirmReviewThreads,
  isReviewFile,
  openReviewThread,
  readReview,
  removeReviewThread,
} from '../features/blog-review/interface/review-store.ts';
import {
  parseMessageInput,
  parseOpenInput,
  REVIEW_API_PATH,
  REVIEW_UPDATE_EVENT,
  ReviewError,
  ReviewShapeError,
} from '../features/blog-review/interface/review.ts';
import type {
  Review,
  ReviewTarget,
} from '../features/blog-review/interface/review.ts';

export type ReviewStore = {
  read: (slug: string) => Promise<Review>;
  open: (
    slug: string,
    input: { target: ReviewTarget; text: string },
  ) => Promise<Review>;
  addMessage: (
    slug: string,
    input: { threadId: string; text: string },
  ) => Promise<Review>;
  remove: (slug: string, threadId: string) => Promise<Review>;
  confirm: (slug: string, threadIds: string[]) => Promise<Review>;
};

type ReviewRequest = {
  method: string;
  path: string;
  secFetchSite: string | undefined;
  body: unknown;
};

type ReviewResponse = { status: number; body: unknown };

const inputOf = <T>(parse: (body: unknown) => T, body: unknown): T | null => {
  try {
    return parse(body);
  } catch (error) {
    if (error instanceof ReviewShapeError) {
      return null;
    }
    throw error;
  }
};

const SLUG = '([a-z0-9-]+)';
// field の pattern は v フラグの正規表現なので、文字クラスの - を逃がす
const THREAD_ID = String.raw`([0-9a-f\-]+)`;

// field.list は並びの欠けと null を空の並びとして通すので、optional にして、並びが無い本文を見分ける
const confirmSchema = toStandardSchema(
  field.object({
    threadIds: field.optional(
      field.list(field.string({ required: true, pattern: THREAD_ID })),
    ),
  }),
);

const threadIdsOf = (body: unknown): string[] | null => {
  const parsed = confirmSchema['~standard'].validate(body);
  return parsed.issues === undefined ? (parsed.value.threadIds ?? null) : null;
};

const REVIEW_ROUTE = new RegExp(`^/${SLUG}$`, 'u');
const CONFIRM_ROUTE = new RegExp(`^/${SLUG}/confirm$`, 'u');
const THREADS_ROUTE = new RegExp(`^/${SLUG}/threads$`, 'u');
const THREAD_ROUTE = new RegExp(`^/${SLUG}/threads/${THREAD_ID}$`, 'u');
const MESSAGES_ROUTE = new RegExp(
  `^/${SLUG}/threads/${THREAD_ID}/messages$`,
  'u',
);

const errorOf = (status: number, message: string): ReviewResponse => ({
  status,
  body: { error: message },
});

const methodNotAllowed = (method: string): ReviewResponse =>
  errorOf(405, `${method} は使えません`);

const route = async (
  { method, path, body }: ReviewRequest,
  store: ReviewStore,
): Promise<ReviewResponse> => {
  const review = REVIEW_ROUTE.exec(path);
  if (review !== null) {
    const [, slug = ''] = review;
    return method === 'GET'
      ? { status: 200, body: await store.read(slug) }
      : methodNotAllowed(method);
  }
  const confirm = CONFIRM_ROUTE.exec(path);
  if (confirm !== null) {
    const [, slug = ''] = confirm;
    if (method !== 'POST') {
      return methodNotAllowed(method);
    }
    const threadIds = threadIdsOf(body);
    return threadIds === null
      ? errorOf(400, '確認済みにするスレッドの形が違います')
      : { status: 200, body: await store.confirm(slug, threadIds) };
  }
  const threads = THREADS_ROUTE.exec(path);
  if (threads !== null) {
    const [, slug = ''] = threads;
    if (method !== 'POST') {
      return methodNotAllowed(method);
    }
    const input = inputOf(parseOpenInput, body);
    return input === null
      ? errorOf(400, '選んだ箇所か依頼の形が違います')
      : { status: 200, body: await store.open(slug, input) };
  }
  const messages = MESSAGES_ROUTE.exec(path);
  if (messages !== null) {
    const [, slug = '', threadId = ''] = messages;
    if (method !== 'POST') {
      return methodNotAllowed(method);
    }
    const input = inputOf(parseMessageInput, body);
    return input === null
      ? errorOf(400, '追記の形が違います')
      : {
          status: 200,
          body: await store.addMessage(slug, { threadId, ...input }),
        };
  }
  const thread = THREAD_ROUTE.exec(path);
  if (thread !== null) {
    const [, slug = '', threadId = ''] = thread;
    return method === 'DELETE'
      ? { status: 200, body: await store.remove(slug, threadId) }
      : methodNotAllowed(method);
  }
  return errorOf(404, `${path} はありません`);
};

// コメントは Claude Code が依頼として読むので、ほかのサイトのページから dev サーバーへ書かせない。
// 同じ origin の fetch だけが Sec-Fetch-Site: same-origin を送る
export const handleReviewRequest = async (
  request: ReviewRequest,
  store: ReviewStore,
): Promise<ReviewResponse> => {
  if (request.secFetchSite !== 'same-origin') {
    return errorOf(403, 'このページの外からは読み書きできません');
  }
  try {
    return await route(request, store);
  } catch (error) {
    if (error instanceof ReviewError) {
      return errorOf(error.reason === 'not-found' ? 404 : 409, error.message);
    }
    throw error;
  }
};

const MAX_BODY_BYTES = 64 * 1024;

const readJsonBody = async (request: IncomingMessage): Promise<unknown> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    if (!(chunk instanceof Buffer)) {
      throw new TypeError('本文を読めません');
    }
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) {
      throw new RangeError('本文が大きすぎます');
    }
    chunks.push(chunk);
  }
  if (size === 0) {
    return null;
  }
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  return value;
};

const fileStore: ReviewStore = {
  read: readReview,
  open: openReviewThread,
  addMessage: addReviewMessage,
  remove: removeReviewThread,
  confirm: confirmReviewThreads,
};

const responseOf = async (
  request: IncomingMessage,
): Promise<ReviewResponse> => {
  const secFetchSite = request.headers['sec-fetch-site'];
  try {
    return await handleReviewRequest(
      {
        method: request.method ?? 'GET',
        path: new URL(request.url ?? '/', 'http://localhost').pathname,
        secFetchSite: Array.isArray(secFetchSite) ? undefined : secFetchSite,
        body: await readJsonBody(request),
      },
      fileStore,
    );
  } catch (error) {
    return errorOf(500, error instanceof Error ? error.message : String(error));
  }
};

const respond = async (
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> => {
  const { status, body } = await responseOf(request);
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(body));
};

export const blogReviewApi: Plugin = {
  name: 'k8o:blog-review-api',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(REVIEW_API_PATH, (request, response) => {
      void respond(request, response);
    });
    // Claude Code の返事はスクリプトがファイルに書くので、開いたままのレビュワーにも読み直させる
    server.watcher.on('all', (_event, path) => {
      if (isReviewFile(path)) {
        server.ws.send({ type: 'custom', event: REVIEW_UPDATE_EVENT });
      }
    });
  },
};
