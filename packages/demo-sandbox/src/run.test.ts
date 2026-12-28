import { runInNewContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BRIDGE_SCRIPT,
  EDIT_BRIDGE_SCRIPT,
  RUNNER_DEMO_SCRIPT,
} from './bridge.ts';
import { buildDemoDocument } from './document.ts';
import { prepareRun } from './run.ts';
import type { Run } from './run.ts';

const NONCE = '00000000-0000-4000-8000-000000000000';

const source = { html: '<p>前</p>', css: 'p {}', js: 'original();' };
const build = (edited: typeof source): string =>
  buildDemoDocument({ name: 'demo', styles: ['body {}'], ...edited });
const prepare = (edited: Partial<typeof source>): Run =>
  prepareRun(build(source), { ...source, ...edited });
const textOf = async ({ document }: Run): Promise<string> => {
  const text = await document;
  if (typeof text !== 'string') throw new TypeError('動かす文書が無い');
  return text;
};
// 実行ページで動かす文書が、data: の URL から読む js
const scriptOf = async (run: Run): Promise<string> => {
  const [, url = ''] =
    / src="data:text\/javascript;charset=utf-8,([^"]*)"/u.exec(
      await textOf(run),
    ) ?? [];
  return decodeURIComponent(url);
};

beforeEach(() => {
  vi.stubGlobal('location', { origin: 'https://k8o.example' });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock('./time-limit.ts');
});

describe('prepareRun', () => {
  describe('正常系', () => {
    it('js が元のままなら、書き換えた html と css を入れて srcdoc で動かす', () => {
      const edited = { html: '<p>後</p>', css: 'p {\n  margin: 0;\n}' };

      expect(prepare(edited)).toMatchObject({
        place: 'srcdoc',
        document: build({ ...source, ...edited }),
      });
    });

    it('書き換えた js は、終わらない処理を止める見張りを入れて実行ページで動かす', async () => {
      const run = prepare({ js: 'for (;;) {}' });

      expect(run.place).toBe('runner');
      await expect(scriptOf(run)).resolves.toContain(
        'for (;;) {/*<*/if(--__k8oRest[0]<0)',
      );
    });

    it('実行ページで動かす文書は、画像などを埋め込む側の origin から読む', async () => {
      const document = await textOf(prepare({ js: 'edited();' }));

      expect(document).toContain('img-src https://k8o.example blob:;');
      expect(document).not.toContain('.invalid');
    });

    it('実行ページでは、見張りのエラーを隠す処理、エラーを知らせる橋渡し、例の js、準備ができたと知らせる橋渡しの順に動かす', async () => {
      const document = await textOf(prepare({ js: 'edited();' }));
      const places = [
        `>\n${RUNNER_DEMO_SCRIPT}\n</script>`,
        `>\n${EDIT_BRIDGE_SCRIPT}\n</script>`,
        ' src="data:text/javascript;',
        `>\n${BRIDGE_SCRIPT}\n</script>`,
      ].map((text) => document.indexOf(text));

      expect(places).not.toContain(-1);
      expect(places).toStrictEqual(places.toSorted((a, b) => a - b));
    });

    it('実行ページで動かす js は、最初の処理を終えたところで、準備ができたと知らせる', async () => {
      const calls: string[] = [];
      const run = prepare({ js: "const parent = '例の js'; log(parent);" });
      runInNewContext(await scriptOf(run), {
        log: (text: string) => calls.push(text),
        parent: {
          postMessage: ({ type }: { type: string }) => calls.push(type),
        },
        performance,
        queueMicrotask,
      });
      await Promise.resolve();

      expect(calls).toStrictEqual(['例の js', 'k8o-demo:ready']);
    });

    it('scriptLine は、js の1行目が文書の何行目に入ったかを指す', async () => {
      const run = prepare({ css: 'p {\n  margin: 0;\n}' });

      expect((await textOf(run)).split('\n')[run.scriptLine]).toBe(source.js);
    });

    it('実行ページで動かす js は、文書とは別に1行目から数える', async () => {
      const run = prepare({ js: 'edited();', css: 'p {\n  margin: 0;\n}' });

      expect((await scriptOf(run)).split('\n')[run.scriptLine]).toContain(
        'edited();',
      );
    });
  });

  describe('異常系', () => {
    it('実行ページでも、html に書いた script は動かさない', async () => {
      vi.spyOn(crypto, 'randomUUID').mockReturnValue(NONCE);
      const html = '<script>fromHtml();</script>';
      const document = await textOf(prepare({ html, js: 'edited();' }));

      // 橋渡しの2つと、履歴の操作を止めるものと、js と、js を直に書く所に残る空のもの
      expect(document.split(`<script nonce="${NONCE}"`)).toHaveLength(6);
      expect(document).toContain(` script-src 'nonce-${NONCE}';`);
      expect(document).toContain(`<body>\n${html}\n</body>`);
    });

    it('実行ページで動かす文書に、見張りの入っていない js を残さない', async () => {
      const js = 'for (;;) {}';

      await expect(textOf(prepare({ js }))).resolves.not.toContain(js);
    });

    it('読めない js は、動かさずに行を知らせる', async () => {
      await expect(
        prepare({ js: 'a;\nconst = 1;' }).document,
      ).resolves.toStrictEqual({
        message: 'SyntaxError: Unexpected token',
        line: 2,
      });
    });

    it('入れ子が深すぎて見張りを入れられない js も、動かさずに知らせる', async () => {
      await expect(
        prepare({ js: `x${'.a()'.repeat(20_000)}` }).document,
      ).resolves.toStrictEqual({
        message: expect.stringContaining('RangeError'),
        line: undefined,
      });
    });

    it('見張りのファイルを読めなければ、動かす文書を作らない', async () => {
      vi.doMock('./time-limit.ts', () => {
        throw new Error('読めない');
      });

      await expect(
        prepare({ js: 'edited();' }).document,
      ).resolves.toBeUndefined();
    });
  });

  describe('エッジケース', () => {
    it('書き換えた css に </style> を書いても、css の終わる所は変わらない', () => {
      const css = '/* </style> */';

      expect(prepare({ css }).document).toBe(build({ ...source, css }));
    });

    it('実行ページで動かす js は、HTML や URL や置き換えで意味を持つ字があっても変わらない', async () => {
      const js = `a('"</script>&amp;%22#$&日本語');`;

      await expect(scriptOf(prepare({ js }))).resolves.toContain(js);
    });

    it('対になっていないサロゲートがある js も、動かす文書にする', async () => {
      await expect(
        scriptOf(prepare({ js: "a('\uD83D');" })),
      ).resolves.toContain("a('\uFFFD');");
    });
  });
});
