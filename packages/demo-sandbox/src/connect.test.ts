import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import { connectFrame } from './connect.ts';
import type { Connection } from './connect.ts';
import type { FrameMessage } from './messages.ts';

type Listener = (event: object) => void;

type Opened = Connection & {
  post: Mock;
  events: FrameMessage[];
  receive: (data: object, source?: object) => void;
};

let listeners: Listener[] = [];

beforeEach(() => {
  vi.stubGlobal('addEventListener', (_type: string, listener: Listener) => {
    listeners.push(listener);
  });
  vi.stubGlobal('removeEventListener', (_type: string, removed: Listener) => {
    listeners = listeners.filter((listener) => listener !== removed);
  });
});

afterEach(() => {
  listeners = [];
  vi.unstubAllGlobals();
});

const open = (): Opened => {
  const post = vi.fn();
  const contentWindow = { postMessage: post };
  const events: FrameMessage[] = [];
  const connection = connectFrame(
    { contentWindow } as unknown as HTMLIFrameElement,
    (event) => {
      events.push(event);
    },
  );
  const receive = (data: object, source: object = contentWindow): void => {
    for (const listener of listeners) listener({ source, data });
  };
  return { ...connection, post, events, receive };
};

const READY = { type: 'k8o-demo:ready' };

describe('connectFrame', () => {
  describe('正常系', () => {
    it('例から届いた合図を知らせる', () => {
      const { events, receive } = open();
      receive(READY);
      receive({ type: 'k8o-demo:height', height: 56 });

      expect(events).toStrictEqual([
        READY,
        { type: 'k8o-demo:height', height: 56 },
      ]);
    });

    it('配色を例に送る', () => {
      const { post, sendColorScheme } = open();
      sendColorScheme('dark');

      expect(post.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:color-scheme', colorScheme: 'dark' }, '*'],
      ]);
    });
  });

  describe('異常系', () => {
    it('ほかの window から届いた合図は受けない', () => {
      const { events, receive } = open();
      receive(READY, {});

      expect(events).toStrictEqual([]);
    });
  });

  describe('エッジケース', () => {
    it('閉じたあとに届いた合図は知らせない', () => {
      const { events, receive, close } = open();
      close();
      receive(READY);

      expect(events).toStrictEqual([]);
    });
  });
});
