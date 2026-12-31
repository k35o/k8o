import { runInNewContext } from 'node:vm';

import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import { addTimeLimit } from '../host/time-limit.ts';
import { RUNNER_DEMO_SCRIPT } from './runner-bridge.ts';

describe('RUNNER_DEMO_SCRIPT', () => {
  const runDemo = (
    js: string,
    globals: object = {},
  ): Record<'post' | 'move', Mock> & {
    fire: (type: string, event: object) => void;
  } => {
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
