import { MESSAGE, readFrameMessage } from '../messages.ts';
import type { FrameMessage } from '../messages.ts';
import type { RunnerDocument, UnreadableJs } from './run.ts';

const LOAD_TIMEOUT_MS = 10_000;
const REPLY_TIMEOUT_MS = 3000;
// 読者の js は橋渡しを通さずに合図を送れるので、橋渡しが送る数とは別に、受ける側でも数える。ready も数えるのは、
// 埋め込む側が ready のたびに配色と css を送り返し、js が真似て返すと、行き来が倍々に増えるため
const MAX_RECEIVED = 20;

// 固まった実行ページは、枠を作り直しても同じプロセスに戻り、読めないように見える。一度でも読めていて、回線も
// 切れていなければ、通信ではなくコードのせいとみる
let hasLoaded = false;

export type ColorScheme = 'light' | 'dark';

export type FrameEvent =
  | Exclude<FrameMessage, { type: typeof MESSAGE.runnerReady }>
  | ({ type: 'unreadable' } & UnreadableJs)
  | { type: 'failed'; reason: 'unreachable' | 'stuck' };

export type Connection = {
  // css は、書き換えて試す例（LiveDemo）だけが渡す
  send: (latest: {
    colorScheme: ColorScheme;
    css?: string | undefined;
  }) => void;
  close: () => void;
};

// iframe 1つとのやりとり。相手は sandbox で origin を持たないので、送り主は event.source で確かめる。
// runnerDocument は、実行ページの枠にだけ渡す
export const connectFrame = (
  frame: HTMLIFrameElement,
  onEvent: (event: FrameEvent) => void,
  runnerDocument?: RunnerDocument,
): Connection => {
  const runner = Promise.withResolvers<undefined>();
  let isClosed = false;
  let sentCss: string | undefined;
  let loads = 0;
  // 同じ知らせは数えない。ready のたびに css を送り直すと、例は同じ知らせをくり返す
  const reports = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const post = (message: Readonly<Record<string, unknown>>): void => {
    frame.contentWindow?.postMessage(message, '*');
  };

  const failAfter = (ms: number, reason: 'unreachable' | 'stuck'): void => {
    timer = setTimeout(() => {
      onEvent({ type: 'failed', reason });
    }, ms);
  };

  const listen = (event: MessageEvent<unknown>): void => {
    // 実行ページが origin を持っていたら、応答の頭の sandbox が効いていない。文書を送らない
    if (event.source !== frame.contentWindow || event.origin !== 'null') return;
    const message = readFrameMessage(event.data);
    if (message === undefined) return;
    if (message.type === MESSAGE.runnerReady) {
      hasLoaded = true;
      runner.resolve(undefined);
      return;
    }
    if (message.type === MESSAGE.height) {
      clearTimeout(timer);
    } else if (message.type === MESSAGE.ready) {
      clearTimeout(timer);
      if (loads === MAX_RECEIVED) return;
      loads += 1;
    } else {
      const report = JSON.stringify(message);
      if (reports.size === MAX_RECEIVED || reports.has(report)) return;
      reports.add(report);
    }
    onEvent(message);
  };

  // 例がほかのページへ移ろうとして止まると、違反は例ではなく、枠を持つ文書に届く。実行ページの中の例のことは、
  // 実行ページが知らせる
  const listenViolation = ({
    effectiveDirective,
    blockedURI,
  }: SecurityPolicyViolationEvent): void => {
    if (effectiveDirective !== 'frame-src') return;
    onEvent({ type: MESSAGE.blocked, by: 'navigation', what: blockedURI });
  };

  const sendDocument = async (pending: RunnerDocument): Promise<void> => {
    const document = await pending;
    if (typeof document === 'string') await runner.promise;
    if (isClosed) return;
    clearTimeout(timer);
    if (document === undefined) {
      onEvent({ type: 'failed', reason: 'unreachable' });
    } else if (typeof document === 'string') {
      failAfter(REPLY_TIMEOUT_MS, 'stuck');
      post({ type: MESSAGE.run, document });
    } else {
      onEvent({ type: 'unreadable', ...document });
    }
  };

  addEventListener('message', listen);
  if (runnerDocument === undefined) {
    addEventListener('securitypolicyviolation', listenViolation);
  } else {
    failAfter(
      LOAD_TIMEOUT_MS,
      hasLoaded && navigator.onLine ? 'stuck' : 'unreachable',
    );
    void sendDocument(runnerDocument);
  }

  return {
    send: ({ colorScheme, css }) => {
      post({ type: MESSAGE.colorScheme, colorScheme });
      if (css === undefined) return;
      // 例は、css が替わると止めたものを知らせ直す
      if (css !== sentCss) reports.clear();
      sentCss = css;
      post({ type: MESSAGE.css, css });
    },
    close: () => {
      isClosed = true;
      clearTimeout(timer);
      removeEventListener('message', listen);
      removeEventListener('securitypolicyviolation', listenViolation);
    },
  };
};
