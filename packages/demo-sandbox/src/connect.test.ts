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

let listeners: Array<{ type: string; listener: Listener }> = [];

beforeEach(() => {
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
    dispatch('message', { source, data });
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
      const { post, send } = open();
      send({ colorScheme: 'dark' });

      expect(post.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:color-scheme', colorScheme: 'dark' }, '*'],
      ]);
    });

    it('css を渡すと、空でも配色と一緒に送る', () => {
      const { post, send } = open();
      send({ colorScheme: 'light', css: '' });

      expect(post.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:color-scheme', colorScheme: 'light' }, '*'],
        [{ type: 'k8o-demo:css', css: '' }, '*'],
      ]);
    });

    it('例がほかのページへ移ろうとして止まったら、行き先を知らせる', () => {
      const { events } = open();
      violate('frame-src', 'https://example.com');

      expect(events).toStrictEqual([
        {
          type: 'k8o-demo:blocked',
          by: 'navigation',
          what: 'https://example.com',
        },
      ]);
    });
  });

  describe('異常系', () => {
    it('ほかの window から届いた合図は受けない', () => {
      const { events, receive } = open();
      receive(READY, {});

      expect(events).toStrictEqual([]);
    });

    it('埋め込む側が自分で起こした違反は知らせない', () => {
      const { events } = open();
      violate('img-src', 'https://example.com');

      expect(events).toStrictEqual([]);
    });
  });

  describe('エッジケース', () => {
    it('閉じたあとに届いた合図と違反は知らせない', () => {
      const { events, receive, close } = open();
      close();
      receive(READY);
      violate('frame-src', 'https://example.com');

      expect(events).toStrictEqual([]);
    });
  });
});
