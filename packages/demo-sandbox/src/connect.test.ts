import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import type { Connection, FrameEvent } from './connect.ts';
import type { RunnerDocument } from './run.ts';

type Listener = (event: object) => void;

type Opened = Connection & {
  post: Mock;
  events: FrameEvent[];
  receive: (
    data: object,
    from?: { source?: object; origin?: string },
  ) => Promise<void>;
};

let listeners: Array<{ type: string; listener: Listener }> = [];

beforeEach(() => {
  // 実行ページを一度でも読めたかは、モジュールが持ち、次の枠に引き継ぐ
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('addEventListener', (type: string, listener: Listener) => {
    listeners.push({ type, listener });
  });
  vi.stubGlobal('removeEventListener', (target: string, removed: Listener) => {
    listeners = listeners.filter(
      ({ type, listener }) => type !== target || listener !== removed,
    );
  });
});

afterEach(() => {
  listeners = [];
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const dispatch = (target: string, event: object): void => {
  for (const { type, listener } of listeners) {
    if (type === target) listener(event);
  }
};

// 埋め込む側の文書に届いた CSP の違反
const violate = (effectiveDirective: string, blockedURI: string): void => {
  dispatch('securitypolicyviolation', { effectiveDirective, blockedURI });
};

const wait = async (ms: number): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
};

// runnerDocument を渡すと、実行ページの枠になる
const open = async (runnerDocument?: RunnerDocument): Promise<Opened> => {
  const { connectFrame } = await import('./connect.ts');
  const post = vi.fn();
  const contentWindow = { postMessage: post };
  const events: FrameEvent[] = [];
  const connection = connectFrame(
    { contentWindow } as unknown as HTMLIFrameElement,
    (event) => {
      events.push(event);
    },
    runnerDocument,
  );
  await wait(0);
  return {
    ...connection,
    post,
    events,
    receive: async (data, from) => {
      dispatch('message', {
        source: contentWindow,
        origin: 'null',
        ...from,
        data,
      });
      await wait(0);
    },
  };
};

const openRunner = (document = '<p>例</p>'): Promise<Opened> =>
  open(Promise.resolve(document));

const RUNNER_READY = { type: 'k8o-runner:ready' };
const READY = { type: 'k8o-demo:ready' };
const HEIGHT = { type: 'k8o-demo:height', height: 56 };

describe('connectFrame', () => {
  describe('正常系', () => {
    it('例から届いた合図を知らせる', async () => {
      const { events, receive } = await open();
      await receive(READY);
      await receive(HEIGHT);

      expect(events).toStrictEqual([READY, HEIGHT]);
    });

    it('配色を例に送る', async () => {
      const { post, send } = await open();
      send({ colorScheme: 'dark' });

      expect(post.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:color-scheme', colorScheme: 'dark' }, '*'],
      ]);
    });

    it('css を渡すと、空でも配色と一緒に送る', async () => {
      const { post, send } = await open();
      send({ colorScheme: 'light', css: '' });

      expect(post.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:color-scheme', colorScheme: 'light' }, '*'],
        [{ type: 'k8o-demo:css', css: '' }, '*'],
      ]);
    });

    it('例がほかのページへ移ろうとして止まったら、行き先を知らせる', async () => {
      const { events } = await open();
      violate('frame-src', 'https://example.com');

      expect(events).toStrictEqual([
        {
          type: 'k8o-demo:blocked',
          by: 'navigation',
          what: 'https://example.com',
        },
      ]);
    });

    it('実行ページと文書のどちらが先にそろっても、文書を1回だけ送る', async () => {
      const slow = Promise.withResolvers<string>();
      const runnerFirst = await open(slow.promise);
      await runnerFirst.receive(RUNNER_READY);
      expect(runnerFirst.post).not.toHaveBeenCalled();
      slow.resolve('<p>例</p>');
      await wait(0);
      const documentFirst = await openRunner();
      await documentFirst.receive(RUNNER_READY);
      await documentFirst.receive(RUNNER_READY);

      const sent = [[{ type: 'k8o-runner:run', document: '<p>例</p>' }, '*']];
      expect(runnerFirst.post.mock.calls).toStrictEqual(sent);
      expect(documentFirst.post.mock.calls).toStrictEqual(sent);
    });

    it('実行ページの例から返事が届いたら、固まったとは見なさない', async () => {
      const { events, receive } = await openRunner();
      await receive(RUNNER_READY);
      await receive(READY);
      await wait(60_000);

      expect(events).toStrictEqual([READY]);
    });
  });

  describe('異常系', () => {
    it('ほかの window から届いた合図は受けない', async () => {
      const { post, events, receive } = await openRunner();
      await receive(RUNNER_READY, { source: {} });
      await receive(READY, { source: {} });

      expect(post).not.toHaveBeenCalled();
      expect(events).toStrictEqual([]);
    });

    it('origin を持ったままの実行ページには、文書を送らない', async () => {
      const { post, receive } = await openRunner();
      await receive(RUNNER_READY, { origin: 'https://runner.example' });

      expect(post).not.toHaveBeenCalled();
    });

    it('埋め込む側が自分で起こした違反は知らせない', async () => {
      const { events } = await open();
      violate('img-src', 'https://example.com');

      expect(events).toStrictEqual([]);
    });

    it.each([
      ['実行ページを10秒たっても読めない', [], 10_000, 'unreachable'],
      ['文書を送って3秒たっても返事が無い', [RUNNER_READY], 3000, 'stuck'],
    ])('%sなら、失敗を1回だけ知らせる', async (_, received, ms, reason) => {
      const { events, receive } = await openRunner();
      for (const message of received) await receive(message);
      await wait(ms - 1);
      expect(events).toStrictEqual([]);
      await wait(60_000);

      expect(events).toStrictEqual([{ type: 'failed', reason }]);
    });

    it.each([
      { type: 'k8o-demo:error', message: 'だめ', line: 1 },
      { type: 'k8o-demo:blocked', by: 'call', what: 'alert' },
    ])('例の知らせ（$type）は、返事とは見なさない', async (report) => {
      const { events, receive } = await openRunner();
      await receive(RUNNER_READY);
      await receive(report);
      await wait(3000);

      expect(events).toStrictEqual([
        report,
        { type: 'failed', reason: 'stuck' },
      ]);
    });

    it.each([
      [
        '読めない js の行は',
        { message: 'だめ', line: 2 },
        { type: 'unreadable', message: 'だめ', line: 2 },
      ],
      [
        '見張りのファイルを読めなかったことは',
        undefined,
        { type: 'failed', reason: 'unreachable' },
      ],
    ])(
      '%s、実行ページを待たずに知らせ、何も動かさない',
      async (_, document, event) => {
        const { post, events, receive } = await open(Promise.resolve(document));
        expect(events).toStrictEqual([event]);
        await receive(RUNNER_READY);
        await wait(60_000);

        expect(events).toStrictEqual([event]);
        expect(post).not.toHaveBeenCalled();
      },
    );
  });

  describe('エッジケース', () => {
    it('閉じたあとに届いた合図と違反は知らせない', async () => {
      const { events, receive, close } = await open();
      close();
      await receive(READY);
      violate('frame-src', 'https://example.com');

      expect(events).toStrictEqual([]);
    });

    it('閉じたあとに実行ページと文書がそろっても、送らず、失敗とも見なさない', async () => {
      const slow = Promise.withResolvers<string>();
      const { post, events, receive, close } = await open(slow.promise);
      await receive(RUNNER_READY);
      close();
      slow.resolve('<p>例</p>');
      await wait(60_000);

      expect(post).not.toHaveBeenCalled();
      expect(events).toStrictEqual([]);
    });

    it('srcdoc の枠は、返事が無くても失敗と見なさない', async () => {
      const { events } = await open();
      await wait(60_000);

      expect(events).toStrictEqual([]);
    });

    it('実行ページの枠では、埋め込む側に届いた移動の違反を知らせない', async () => {
      const { events } = await openRunner();
      violate('frame-src', 'https://example.com');

      expect(events).toStrictEqual([]);
    });

    it.each([
      ['前のコードで固まった', true, 'stuck'],
      ['回線が切れていれば、読めなかった', false, 'unreachable'],
    ])(
      '一度読めた実行ページがまた読めなければ、%sとみる',
      async (_, onLine, reason) => {
        const first = await openRunner('<p>押すと固まる</p>');
        await first.receive(RUNNER_READY);
        await first.receive(READY);
        first.close();
        vi.stubGlobal('navigator', { onLine });
        const { events } = await openRunner('<p>直した</p>');
        await wait(10_000);

        expect(events).toStrictEqual([{ type: 'failed', reason }]);
      },
    );

    it('もう動いている例につなぎ直したら、配色を送って届く高さを返事とみる', async () => {
      const { events, receive } = await openRunner();
      await receive(HEIGHT);
      await wait(60_000);

      expect(events).toStrictEqual([HEIGHT]);
    });

    it('準備ができた合図も、20回までしか受けない', async () => {
      const { events, receive } = await open();
      for (let count = 0; count < 30; count += 1) await receive(READY);

      expect(events).toHaveLength(20);
    });

    it('くり返し届いた同じ知らせは、1件と数える', async () => {
      const { events, receive } = await open();
      const blocked = {
        type: 'k8o-demo:blocked',
        by: 'img-src',
        what: 'https://a.example/a.png',
      };
      for (let count = 0; count < 30; count += 1) await receive(blocked);
      await receive({ type: 'k8o-demo:error', message: 'だめ' });

      expect(events).toStrictEqual([
        blocked,
        { type: 'k8o-demo:error', message: 'だめ', line: undefined },
      ]);
    });

    it('知らせは20件までしか受けず、css を替えたら数え直す', async () => {
      const { events, receive, send } = await open();
      const flood = async (): Promise<void> => {
        for (let count = 0; count < 30; count += 1) {
          await receive({ type: 'k8o-demo:error', message: count.toString() });
        }
      };
      send({ colorScheme: 'light', css: 'a {}' });
      await flood();
      // 自分を読み直し続ける例には、準備ができるたびに同じ css を送り直す
      send({ colorScheme: 'light', css: 'a {}' });
      await flood();
      expect(events).toHaveLength(20);
      send({ colorScheme: 'light', css: 'b {}' });
      await flood();

      expect(events).toHaveLength(40);
    });
  });
});
