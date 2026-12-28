import { runInNewContext } from 'node:vm';

import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import { EDIT_BRIDGE_SCRIPT, RUNNER_DEMO_SCRIPT } from './bridge.ts';
import { addTimeLimit } from './time-limit.ts';

type Opened = {
  window: Record<'alert' | 'confirm' | 'print' | 'prompt', () => unknown>;
  post: Mock;
  style: { replaceChildren: Mock };
  replace: Mock;
  fire: (type: string, event: object) => void;
  receive: (data: object, source?: object) => void;
};

// 例の文書の代わりを渡して、編集用の橋渡しだけを動かす
const open = ({ hasStyle = true } = {}): Opened => {
  const post = vi.fn();
  // vm の中で作られた知らせを写し取り、こちらの Object にそろえてから比べる
  const editor = {
    postMessage: (message: object, target: string) =>
      post({ ...message }, target),
  };
  // sandbox の中の alert の仲間は、何も出さずに、取り消したときの値を返す
  const window = {
    parent: editor,
    alert: (): unknown => undefined,
    confirm: (): unknown => false,
    print: (): unknown => undefined,
    prompt: (): unknown => null,
  };
  const style = { replaceChildren: vi.fn() };
  const replace = vi.fn();
  const listeners = new Map<string, (event: object) => void>();
  runInNewContext(EDIT_BRIDGE_SCRIPT, {
    window,
    location: { replace },
    document: {
      querySelector: (selector: string) =>
        hasStyle && selector === 'style[data-example]' ? style : null,
    },
    addEventListener: (type: string, listener: (event: object) => void) => {
      listeners.set(type, listener);
    },
  });
  return {
    window,
    post,
    style,
    replace,
    fire: (type, event) => listeners.get(type)?.(event),
    receive: (data, source = editor) =>
      listeners.get('message')?.({ source, data }),
  };
};

type UserEvent = { defaultPrevented: boolean; preventDefault: Mock };
type Attributes = Record<string, string>;

const elementOf = (
  attributes: Attributes,
): { getAttribute: (name: string) => string | null } => ({
  getAttribute: (name) => attributes[name] ?? null,
});

const clickOn = (
  attributes: Attributes,
): UserEvent & { composedPath: () => object[] } => {
  const link = {
    ...elementOf(attributes),
    matches: (selector: string) => selector === ':any-link',
  };
  return {
    // 押した所から外へ並ぶ。いちばん外の window と document は matches を持たない
    composedPath: () => [{ matches: () => false }, link, {}],
    defaultPrevented: false,
    preventDefault: vi.fn(),
  };
};

const submitOf = ({
  form = {},
  button = {},
}: {
  form?: Attributes;
  button?: Attributes | null;
} = {}): UserEvent & { target: object; submitter: object | null } => ({
  // 欄の name か id が method だと、form.method はその欄になる
  target: { ...elementOf(form), method: {} },
  submitter: button && {
    ...elementOf(button),
    formMethod: button['formmethod'] ?? '',
  },
  defaultPrevented: false,
  preventDefault: vi.fn(),
});

describe('EDIT_BRIDGE_SCRIPT', () => {
  describe('正常系', () => {
    it('埋め込む側から届いた css だけに差し替える', () => {
      const { style, receive } = open();
      receive({ type: 'k8o-demo:css', css: 'a {}' });
      receive({ type: 'k8o-demo:css', css: 'b {}' }, {});
      receive({ type: 'k8o-demo:color-scheme', colorScheme: 'dark' });

      expect(style.replaceChildren.mock.calls).toStrictEqual([['a {}']]);
    });

    it('文書の中のリンクは、文書を替えずにその場所へ動かす', () => {
      const { post, fire, replace } = open();
      const click = clickOn({ href: '#top' });
      fire('click', click);

      expect(click.preventDefault).toHaveBeenCalledOnce();
      expect(replace).toHaveBeenCalledWith('about:srcdoc#top');
      expect(post).not.toHaveBeenCalled();
    });
  });

  describe('異常系', () => {
    it.each([{ href: 'https://a.example/#top' }, { 'xlink:href': '/about' }])(
      'リンク（%o）で文書が替わるのを止め、行き先を知らせる',
      (attributes) => {
        const { post, fire } = open();
        const click = clickOn(attributes);
        fire('click', click);

        expect(click.preventDefault).toHaveBeenCalledOnce();
        expect(post.mock.calls).toStrictEqual([
          [
            {
              type: 'k8o-demo:blocked',
              by: 'navigation',
              what: Object.values(attributes)[0],
            },
            '*',
          ],
        ]);
      },
    );

    it.each([
      [{ form: { action: '/send', method: 'post' } }, '/send'],
      [{ form: { action: '/a' }, button: { formaction: '/b' } }, '/b'],
      // 送信ボタンの無いフォームを Enter で送ると、submitter は null になる
      [{ button: null }, ''],
    ])(
      'フォーム（%j）の送信で文書が替わるのを止め、行き先（%j）を知らせる',
      (attributes, what) => {
        const { post, fire } = open();
        const submit = submitOf(attributes);
        fire('submit', submit);

        expect(submit.preventDefault).toHaveBeenCalledOnce();
        expect(post.mock.calls).toStrictEqual([
          [{ type: 'k8o-demo:blocked', by: 'form-action', what }, '*'],
        ]);
      },
    );

    it.each([
      ['alert', undefined],
      ['confirm', false],
      ['print', undefined],
      ['prompt', null],
    ] as const)(
      '%s を呼ぶと、使えないことを知らせ、sandbox の中での値（%s）を返す',
      (name, result) => {
        const { window, post } = open();

        expect(window[name]()).toBe(result);
        expect(post.mock.calls).toStrictEqual([
          [{ type: 'k8o-demo:blocked', by: 'call', what: name }, '*'],
        ]);
      },
    );

    it('CSP で止まった読み込みを、種類と相手で知らせる', () => {
      const { post, fire } = open();
      fire('securitypolicyviolation', {
        disposition: 'enforce',
        effectiveDirective: 'img-src',
        blockedURI: 'https://a.example/a.png',
      });

      expect(post.mock.calls).toStrictEqual([
        [
          {
            type: 'k8o-demo:blocked',
            by: 'img-src',
            what: 'https://a.example/a.png',
          },
          '*',
        ],
      ]);
    });

    it('エラーの文は、投げた値から作る', () => {
      const { post, fire } = open();
      // DOMException を投げると、イベントの message は Uncaught だけになる
      fire('error', {
        error: new DOMException('だめ', 'NotAllowedError'),
        message: 'Uncaught',
        lineno: 3,
      });

      expect(post.mock.calls).toStrictEqual([
        [
          { type: 'k8o-demo:error', message: 'NotAllowedError: だめ', line: 3 },
          '*',
        ],
      ]);
    });

    it('受け取られなかった Promise の失敗も、行の無いエラーとして知らせる', () => {
      const { post, fire } = open();
      fire('unhandledrejection', { reason: new TypeError('だめ') });

      expect(post.mock.calls).toStrictEqual([
        [
          {
            type: 'k8o-demo:error',
            message: 'TypeError: だめ',
            line: undefined,
          },
          '*',
        ],
      ]);
    });
  });

  describe('エッジケース', () => {
    it.each([
      ['報告だけの違反', { disposition: 'report', blockedURI: 'inline' }],
      [
        '投げたエラーとしても届く eval の違反',
        { disposition: 'enforce', blockedURI: 'eval' },
      ],
    ])('%s は、知らせない', (_, violation) => {
      const { post, fire } = open();
      fire('securitypolicyviolation', {
        ...violation,
        effectiveDirective: 'script-src',
      });

      expect(post).not.toHaveBeenCalled();
    });

    it.each([
      [
        'リンクでない所',
        { ...clickOn({}), composedPath: () => [{ matches: () => false }, {}] },
      ],
      [
        'window.matches が id="matches" の要素になる文書で、リンクでない所',
        { ...clickOn({}), composedPath: () => [{ matches: {} }] },
      ],
      [
        '編集できる所のリンク',
        {
          ...clickOn({}),
          composedPath: () => [
            { matches: () => true, isContentEditable: true },
          ],
        },
      ],
      [
        '例の js が自分で扱ったリンク',
        { ...clickOn({ href: '/about' }), defaultPrevented: true },
      ],
    ])('%sを押しても、何もしない', (_, click) => {
      const { post, fire } = open();
      fire('click', click);

      expect(click.preventDefault).not.toHaveBeenCalled();
      expect(post).not.toHaveBeenCalled();
    });

    it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'])(
      '%s を押しながらリンクを押すと、例の文書は替わらず新しいタブなどで開くので、何もしない',
      (key) => {
        const { post, fire } = open();
        const click = clickOn({ href: '/about' });
        fire('click', { ...click, [key]: true });

        expect(click.preventDefault).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
      },
    );

    it.each([
      // method の値は、大文字で書いても同じ
      ['ダイアログを閉じるフォーム', submitOf({ form: { method: 'DIALOG' } })],
      [
        'ダイアログを閉じるボタン',
        submitOf({ button: { formmethod: 'dialog' } }),
      ],
      [
        '例の js が自分で扱うフォーム',
        { ...submitOf(), defaultPrevented: true },
      ],
    ])('%sの送信には、何もしない', (_, submit) => {
      const { post, fire } = open();
      fire('submit', submit);

      expect(submit.preventDefault).not.toHaveBeenCalled();
      expect(post).not.toHaveBeenCalled();
    });

    it('長いエラーの文は、500字で切る', () => {
      const { post, fire } = open();
      fire('error', { message: 'あ'.repeat(501), lineno: 1 });

      expect(post.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:error', message: 'あ'.repeat(500), line: 1 }, '*'],
      ]);
    });

    it('同じ知らせは1回だけ、違う知らせも20件までしか送らない', () => {
      const { post, fire } = open();
      for (let count = 0; count < 200; count += 1) {
        fire('error', { message: Math.floor(count / 2).toString(), lineno: 1 });
      }

      expect(post).toHaveBeenCalledTimes(20);
    });

    it('css を差し替えたら、エラーは数え直さず、止めたものだけを知らせ直す', () => {
      const { post, fire, receive } = open();
      const failAndBlock = (): void => {
        fire('error', { message: 'だめ', lineno: 1 });
        fire('click', clickOn({ href: '/about' }));
      };
      failAndBlock();
      post.mockClear();
      receive({ type: 'k8o-demo:css', css: 'a {}' });
      failAndBlock();

      expect(post.mock.calls).toStrictEqual([
        [{ type: 'k8o-demo:blocked', by: 'navigation', what: '/about' }, '*'],
      ]);
    });

    it('例の js が style を消していても、css を受け取って落ちない', () => {
      const { receive } = open({ hasStyle: false });

      expect(() => {
        receive({ type: 'k8o-demo:css', css: 'a {}' });
      }).not.toThrow();
    });
  });
});

describe('RUNNER_DEMO_SCRIPT', () => {
  const runDemo = (
    js: string,
    globals: object = {},
  ): Record<'post' | 'move', Mock> & Pick<Opened, 'fire'> => {
    const post = vi.fn();
    const move = vi.fn();
    const listeners = new Map<string, (event: object) => void>();
    runInNewContext(
      `'use strict';
class History { back() { move(); } forward() { move(); } go() { move(); } }
${RUNNER_DEMO_SCRIPT}
${js}`,
      {
        move,
        parent: {
          postMessage: (message: object, target: string) =>
            post({ ...message }, target),
        },
        addEventListener: (type: string, listener: (event: object) => void) => {
          listeners.set(type, listener);
        },
        performance,
        ...globals,
      },
    );
    return {
      post,
      move,
      fire: (type, event) => listeners.get(type)?.(event),
    };
  };

  describe('異常系', () => {
    it('履歴を動かさず、使えないことを知らせる', () => {
      const { post, move } = runDemo(
        "for (const name of ['back', 'forward', 'go']) new History()[name]();",
      );

      expect(move).not.toHaveBeenCalled();
      expect(post.mock.calls).toStrictEqual(
        ['history.back', 'history.forward', 'history.go'].map((what) => [
          { type: 'k8o-demo:blocked', by: 'call', what },
          '*',
        ]),
      );
    });

    it('例の js が parent に代入すると、その行のエラーになる', () => {
      expect(() => runDemo('parent = {};')).toThrow(/parent/u);
    });

    it('例の js が parent への代入のエラーを受け止めても、知らせる相手は変わらない', () => {
      const { post } = runDemo(
        'try { parent = {}; } catch {} new History().back();',
      );

      expect(post).toHaveBeenCalledOnce();
    });

    it.each([
      '() => a',
      '() => { a(); }',
      'async () => { for (const b of a) await b(() => ({ c: 1 })); }',
      'async () => (await (await a).b).c',
      'async () => await a',
      '(a) => a.filter((b) => b > 1).map((b) => [b]).at(() => { return 1; })',
    ])(
      'エラーの文に入った関数のコード（%s）を、読者が書いた字に戻す',
      (code) => {
        const { post } = runDemo(
          addTimeLimit(
            `parent.postMessage({ text: String(new TypeError(${code})) }, '*');`,
          ),
        );

        expect(post).toHaveBeenCalledWith({ text: `TypeError: ${code}` }, '*');
      },
    );

    it.each([
      ['error', 'error'],
      ['unhandledrejection', 'reason'],
    ])(
      '見張りが終わらない js を抜けるのに投げたエラーは、%s のイベントを橋渡しに渡さない',
      (type, key) => {
        let now = 0;
        const keep = vi.fn();
        const stopImmediatePropagation = vi.fn();
        const { fire } = runDemo(
          addTimeLimit(
            'try { for (let i = 0; i < 100000; i++); } catch (error) { keep(error); }',
          ),
          {
            keep,
            performance: { now: () => (now += 1) },
            document: { createTreeWalker: () => ({ nextNode: () => null }) },
          },
        );
        fire(type, {
          [key]: keep.mock.lastCall?.[0],
          stopImmediatePropagation,
        });

        expect(stopImmediatePropagation).toHaveBeenCalledOnce();
      },
    );

    it.each([
      ['(await {})();', '(intermediate value) is not a function'],
      ['[...await 5];', '(intermediate value) is not iterable'],
      [
        'for await (const a of await 5);',
        '(intermediate value) is not async iterable',
      ],
    ])(
      '待った値の使い方の間違い（%s）を、見張りが無いときと同じ文で知らせる',
      async (code, message) => {
        const { post } = runDemo(
          addTimeLimit(
            `(async () => { ${code} })().catch((error) => parent.postMessage({ text: String(error) }, '*'));`,
          ),
        );

        await vi.waitFor(() => {
          expect(post).toHaveBeenCalledWith(
            { text: `TypeError: ${message}` },
            '*',
          );
        });
      },
    );

    it('Chromium が途中を省いた関数のコードにも、見張りの字を残さない', () => {
      const { post } = runDemo(
        addTimeLimit(
          "try { class A extends ((first, second) => { first(second); }) {} } catch (error) { parent.postMessage({ text: String(error) }, '*'); }",
        ),
      );

      expect(post).toHaveBeenCalledWith(
        {
          text: 'TypeError: Class extends value (first, second) => {...<omitted>... } is not a constructor or null',
        },
        '*',
      );
    });
  });

  describe('エッジケース', () => {
    it.each([
      ['error', { error: new TypeError('だめ') }],
      ['error', { error: null, message: 'ResizeObserver loop' }],
      ['unhandledrejection', { reason: 'だめ' }],
      ['unhandledrejection', { reason: undefined }],
    ])('例の js が起こした %s（%o）は、橋渡しに渡す', (type, event) => {
      const stopImmediatePropagation = vi.fn();
      const { fire } = runDemo('');
      fire(type, { ...event, stopImmediatePropagation });

      expect(stopImmediatePropagation).not.toHaveBeenCalled();
    });

    it('例の js が、どの名前にも値を返す Proxy を投げても、橋渡しに渡す', () => {
      const stopImmediatePropagation = vi.fn();
      const { fire } = runDemo('');
      const error = new Proxy({}, { get: () => () => 'だめ' });
      fire('error', { error, stopImmediatePropagation });

      expect(stopImmediatePropagation).not.toHaveBeenCalled();
    });
  });
});
