import { runInNewContext } from 'node:vm';

import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import { runnerPage } from './runner-page.ts';

const SITE = 'https://k8o.example';
const { html, headers } = runnerPage(SITE);
const script = html.slice(
  html.indexOf('<script>') + '<script>'.length,
  html.indexOf('</script>'),
);

const RUN = { type: 'k8o-runner:run', document: '<p>書き換えた例</p>' };

type Frame = {
  contentWindow: { postMessage: Mock };
  onload?: (() => void) | null;
};

type Opened = {
  embedder: object;
  sentToEmbedder: Mock;
  frames: Frame[];
  load: () => void;
  receive: (
    source: object | null | undefined,
    origin: string,
    data: object,
  ) => void;
  violate: (effectiveDirective: string, blockedURI: string) => void;
};

const open = ({ isTop = false, origin = 'null' } = {}): Opened => {
  const sentToEmbedder = vi.fn();
  // vm の中で作られた合図を写し取り、こちらの Object にそろえてから比べる
  const embedder = {
    postMessage: (message: object, target: string) =>
      sentToEmbedder({ ...message }, target),
  };
  const self = { origin };
  const frames: Frame[] = [];
  let inserted: Frame | undefined;
  const listeners = new Map<string, (event: object) => void>();
  runInNewContext(script, {
    parent: isTop ? self : embedder,
    self,
    addEventListener: (type: string, listener: (event: object) => void) => {
      listeners.set(type, listener);
    },
    document: {
      createElement: (): Frame => ({
        contentWindow: { postMessage: vi.fn() },
      }),
      body: {
        // ページに入れたあとで付けた sandbox は、もう読み始めた文書に効かないので、入れたときの値を写し取る
        replaceChildren: (child: Frame) => {
          frames.splice(0, frames.length, { ...child });
          inserted = child;
        },
      },
    },
  });
  return {
    embedder,
    sentToEmbedder,
    frames,
    load: () => {
      inserted?.onload?.();
    },
    receive: (source, sourceOrigin, data) =>
      listeners.get('message')?.({ source, origin: sourceOrigin, data }),
    violate: (effectiveDirective, blockedURI) =>
      listeners.get('securitypolicyviolation')?.({
        effectiveDirective,
        blockedURI,
      }),
  };
};

describe('runnerPage', () => {
  describe('正常系', () => {
    it('応答の頭が、origin を奪い、埋め込める所と読み込める所を1つのサイトに限る', () => {
      expect(headers).toStrictEqual({
        'Content-Security-Policy': [
          "default-src 'none';",
          "script-src 'unsafe-inline' data:;",
          "worker-src 'none';",
          "style-src 'unsafe-inline';",
          'img-src https://k8o.example/demos/ blob:;',
          'media-src https://k8o.example/demos/;',
          'font-src https://k8o.example/demos/;',
          'base-uri https://k8o.example;',
          "form-action 'none';",
          'frame-ancestors https://k8o.example;',
          'sandbox allow-scripts allow-forms;',
        ].join(' '),
        'Connection-Allowlist': '("https://k8o.example")',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy':
          'camera=(), microphone=(), geolocation=(), picture-in-picture=()',
      });
    });

    it('頭の CSP が欠けても例が外のページへ移れないように、HTML でも止める', () => {
      expect(html).toContain(
        `<head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="frame-src 'none'">\n`,
      );
    });

    it('例の画像を、埋め込むサイトから読む', () => {
      expect(html).toContain('<base href="https://k8o.example/">');
    });

    it('読み終えたことを、埋め込むサイトにだけ知らせる', () => {
      const { sentToEmbedder } = open();

      expect(sentToEmbedder.mock.calls).toStrictEqual([
        [{ type: 'k8o-runner:ready' }, SITE],
      ]);
    });

    it('埋め込むサイトから届いた文書を、sandbox の iframe で動かす', () => {
      const { embedder, frames, receive } = open();
      receive(embedder, SITE, RUN);

      expect(frames).toMatchObject([
        {
          sandbox: 'allow-scripts allow-forms',
          title: '動く例',
          srcdoc: RUN.document,
        },
      ]);
    });

    it('次の文書が届いたら、前の例と入れ替える', () => {
      const { embedder, frames, receive } = open();
      receive(embedder, SITE, RUN);
      receive(embedder, SITE, { ...RUN, document: '<p>次の例</p>' });

      expect(frames).toMatchObject([{ srcdoc: '<p>次の例</p>' }]);
    });

    it('埋め込むサイトと例のあいだの合図を渡す', () => {
      const { embedder, sentToEmbedder, frames, receive } = open();
      receive(embedder, SITE, RUN);
      sentToEmbedder.mockClear();
      const demo = frames[0]?.contentWindow;
      const blocked = { type: 'k8o-demo:blocked', by: 'call', what: 'alert' };
      receive(embedder, SITE, { type: 'k8o-demo:css', css: 'p {}' });
      receive(demo, 'null', { type: 'k8o-demo:height', height: 56 });
      receive(demo, 'null', blocked);

      expect(demo?.postMessage.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:css', css: 'p {}' }, '*'],
      ]);
      expect(sentToEmbedder.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:height', height: 56 }, SITE],
        [blocked, SITE],
      ]);
    });

    it('例から届いた値は、字と数だけを、記事が切る長さより1字だけ長く渡す', () => {
      const { embedder, sentToEmbedder, frames, receive } = open();
      receive(embedder, SITE, RUN);
      sentToEmbedder.mockClear();
      receive(frames[0]?.contentWindow, 'null', {
        type: 'k8o-demo:error',
        message: 'あ'.repeat(1000),
        line: 3,
        height: new Set([56]),
        what: { toString: () => '/about' },
        other: '読まない値',
      });

      expect(sentToEmbedder.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:error', message: 'あ'.repeat(501), line: 3 }, SITE],
      ]);
    });

    it('例の返事が届かないまま枠が読み終わったら、代わりに返事を送る', () => {
      const { embedder, sentToEmbedder, load, receive } = open();
      receive(embedder, SITE, RUN);
      sentToEmbedder.mockClear();
      // 例の文書が先に替わると、送り主が消える
      receive(null, 'null', { type: 'k8o-demo:ready' });
      expect(sentToEmbedder).not.toHaveBeenCalled();
      load();

      expect(sentToEmbedder.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:ready' }, SITE],
      ]);
    });

    it('例がほかのページへ移ろうとして止まったら、行き先を知らせる', () => {
      const { sentToEmbedder, violate } = open();
      violate('frame-src', 'https://example.com');

      expect(sentToEmbedder).toHaveBeenLastCalledWith(
        {
          type: 'k8o-demo:blocked',
          by: 'navigation',
          what: 'https://example.com',
        },
        SITE,
      );
    });
  });

  describe('異常系', () => {
    it.each([
      'https://evil.example',
      'https://k8o.example.evil.example',
      'https://sub.k8o.example',
      'http://k8o.example',
      'null',
    ])('ほかの origin（%s）の親から届いた文書は動かさない', (origin) => {
      const { embedder, frames, receive } = open();
      receive(embedder, origin, RUN);

      expect(frames).toStrictEqual([]);
    });

    it('親でない window から届いた文書は、埋め込むサイトと同じ origin でも動かさない', () => {
      const { frames, receive } = open();
      receive({}, SITE, RUN);

      expect(frames).toStrictEqual([]);
    });

    it('親でも例でもない window から届いた合図は、渡さない', () => {
      const { embedder, sentToEmbedder, frames, receive } = open();
      receive(embedder, SITE, RUN);
      sentToEmbedder.mockClear();
      receive({}, 'null', { type: 'k8o-demo:ready' });

      expect(sentToEmbedder).not.toHaveBeenCalled();
      expect(frames[0]?.contentWindow.postMessage).not.toHaveBeenCalled();
    });

    it.each([
      [
        '頭の sandbox が効かず、origin を持ったまま',
        { origin: 'https://runner.example' },
      ],
      ['最上位で開かれた', { isTop: true }],
    ])('%sなら、何もしない', (_title, options) => {
      const { embedder, sentToEmbedder, frames, receive } = open(options);
      receive(embedder, SITE, RUN);

      expect(sentToEmbedder).not.toHaveBeenCalled();
      expect(frames).toStrictEqual([]);
    });
  });

  describe('エッジケース', () => {
    it('例の返事を渡したあとは、枠が読み終わっても返事を送らない', () => {
      const { embedder, sentToEmbedder, frames, load, receive } = open();
      receive(embedder, SITE, RUN);
      sentToEmbedder.mockClear();
      receive(frames[0]?.contentWindow, 'null', { type: 'k8o-demo:ready' });
      load();

      expect(sentToEmbedder.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:ready' }, SITE],
      ]);
    });

    it('移動のほかの違反は知らせない', () => {
      const { sentToEmbedder, violate } = open();
      sentToEmbedder.mockClear();
      violate('script-src-elem', 'chrome-extension');

      expect(sentToEmbedder).not.toHaveBeenCalled();
    });

    it('文書より先に届いた合図は捨てて、あとの文書を動かす', () => {
      const { embedder, frames, receive } = open();
      receive(embedder, SITE, { type: 'k8o-demo:color-scheme' });
      receive(embedder, SITE, RUN);

      expect(frames).toMatchObject([{ srcdoc: RUN.document }]);
    });
  });
});
