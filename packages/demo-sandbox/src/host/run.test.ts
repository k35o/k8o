import { runInNewContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildDemoDocument, DOCUMENT_SCRIPTS } from '../document.ts';
import { BRIDGE_SCRIPT, EDIT_BRIDGE_SCRIPT } from '../in-demo/bridge.ts';
import { RUNNER_DEMO_SCRIPT } from '../in-demo/runner-bridge.ts';
import { prepareRun } from './run.ts';
import type { Run } from './run.ts';

const NONCE = '00000000-0000-4000-8000-000000000000';

const source = { html: '<p>前</p>', css: 'p {}', js: 'original();' };
const document = buildDemoDocument({
  name: 'demo',
  styles: ['body {}'],
  html: source.html,
  css: source.css,
  scriptPath: '/blog/a/demos/demo/script.js',
});
const SCRIPT_SRC =
  ' src="https://k8o-demo-origin.invalid/blog/a/demos/demo/script.js"';
const prepare = (edited: Partial<typeof source>): Run =>
  prepareRun({ document, js: source.js }, { ...source, ...edited });
const textOf = async (run: Run): Promise<string> => {
  const text = await run.document;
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
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(NONCE);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.doUnmock('./time-limit.ts');
});

describe('prepareRun', () => {
  describe('正常系', () => {
    it('js が元のままなら、書き換えた html と css を入れ、js は記事のファイルから読んで srcdoc で動かす', async () => {
      const run = prepare({ html: '<p>後</p>', css: 'p {\n  margin: 0;\n}' });
      const text = await textOf(run);

      expect(run.place).toBe('srcdoc');
      expect(text).toContain(
        '<style data-example>\np {\n  margin: 0;\n}\n</style>',
      );
      expect(text).toContain('<body>\n<p>後</p>\n</body>');
      expect(text.split(SCRIPT_SRC)).toHaveLength(2);
    });

    it('橋渡しの script の字は、埋め込む側の CSP のハッシュに当たるように変えない', async () => {
      const text = await textOf(prepare({ html: '<p>後</p>' }));

      for (const script of DOCUMENT_SCRIPTS) {
        expect(text).toContain(`>${script}</script>`);
      }
    });

    it('srcdoc でも、js が動いてから、準備ができたと知らせる橋渡しを動かす', async () => {
      const text = await textOf(prepare({ html: '<p>後</p>' }));
      const places = [EDIT_BRIDGE_SCRIPT, SCRIPT_SRC, BRIDGE_SCRIPT].map(
        (part) => text.indexOf(part),
      );

      expect(places).not.toContain(-1);
      expect(places).toStrictEqual(places.toSorted((a, b) => a - b));
    });

    it('書き換えた js は、終わらない処理を止める見張りを入れて実行ページで動かす', async () => {
      const run = prepare({ js: 'for (;;) {}' });

      expect(run.place).toBe('runner');
      await expect(scriptOf(run)).resolves.toContain('for (;;) {/*<*/');
    });

    it('実行ページで動かす文書は、画像などを埋め込む側の origin から読む', async () => {
      const text = await textOf(prepare({ js: 'edited();' }));

      expect(text).toContain('img-src https://k8o.example/demos/ blob:;');
      expect(text).not.toContain('.invalid');
    });

    it('実行ページでは、見張りのエラーを隠す処理、エラーを知らせる橋渡し、例の js、準備ができたと知らせる橋渡しの順に動かす', async () => {
      const text = await textOf(prepare({ js: 'edited();' }));
      const places = [
        `>\n${RUNNER_DEMO_SCRIPT}\n</script>`,
        `>\n${EDIT_BRIDGE_SCRIPT}\n</script>`,
        ' src="data:text/javascript;',
        `>\n${BRIDGE_SCRIPT}\n</script>`,
      ].map((part) => text.indexOf(part));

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

    it('実行ページで動かす js は、書いた1行目が、読む js の1行目になる', async () => {
      const [first] = (await scriptOf(prepare({ js: 'edited();' }))).split(
        '\n',
      );

      expect(first).toContain('edited();');
    });
  });

  describe('異常系', () => {
    it.each([
      // 橋渡しの2つと、例の js
      { place: 'srcdoc', js: source.js, count: 3 },
      // 橋渡しの2つと、RUNNER_DEMO_SCRIPT と、js
      { place: '実行ページ', js: 'edited();', count: 4 },
    ])(
      '$place では、html に書いた script を、例の js を読むものでも動かさない',
      async ({ js, count }) => {
        const html = `<script type="module" src="https://k8o.example/blog/a/demos/demo/script.js"></script>`;
        const text = await textOf(prepare({ html, js }));

        expect(text.match(/<script nonce="/gu)).toHaveLength(count);
        expect(text).toContain(` script-src 'nonce-${NONCE}';`);
        // html の後ろに nonce の付いた script があると、閉じ忘れたタグに nonce を取り込まれる
        expect(text.split(`<body>\n${html}`)[1]).toBe('\n</body>\n</html>\n');
      },
    );

    it('実行ページで動かす文書に、見張りの入っていない js を残さない', async () => {
      const js = 'for (;;) {}';

      await expect(textOf(prepare({ js }))).resolves.not.toContain(js);
    });

    it.each([
      ['a;\nconst = 1;', 'Unexpected token'],
      ['a;\nb(/(/u);', 'Invalid regular expression: /(/u: Unterminated group'],
    ])('読めない js（%j）は、動かさずに行を知らせる', async (js, message) => {
      await expect(prepare({ js }).document).resolves.toStrictEqual({
        message: `SyntaxError: ${message}`,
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
    it('書き換えた css に </style> を書いても、css の終わる所は変わらない', async () => {
      const css = '/* </style> */';

      await expect(textOf(prepare({ css }))).resolves.toContain(
        String.raw`/* <\/style> */`,
      );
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
