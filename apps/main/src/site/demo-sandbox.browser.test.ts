import { scriptHash } from '@k8ordo/framework/vite';
import {
  buildDemoDocument,
  DOCUMENT_SCRIPTS,
} from '@repo/demo-sandbox/document';
import { prepareRun } from '@repo/demo-sandbox/run';
import type { Run } from '@repo/demo-sandbox/run';
import { runnerPage } from '@repo/demo-sandbox/runner-page';
import { chromium } from 'playwright';
import type { Browser, FrameLocator, Page } from 'playwright';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';

import { DEMO_RUNNER_URL } from '@/shared/demo/demo-runner-url';
import { SITE_URL } from '@/shared/site/site-url';

import { DEMO_ASSETS_HEADERS } from './demo-assets';
import { pagePolicy, securityHeaders } from './security-headers';

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
});

const escapeAttribute = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

const SCRIPT_PATH = '/blog/a/demos/demo/script.js';

const toDocument = (html: string): string =>
  buildDemoDocument({
    name: 'demo',
    styles: [],
    html,
    css: '',
    scriptPath: SCRIPT_PATH,
  });

// 本番の CSP を付けた記事のページと、例の js と、実行ページを、本番の名前のまま返して開く。requested は、そのほかへの要求の URL
const openArticle = async ({
  body,
  scripts,
  js = '',
}: {
  body: string;
  scripts: readonly string[];
  js?: string;
}): Promise<{ page: Page; frame: FrameLocator; requested: string[] }> => {
  const hashes = await Promise.all(scripts.map(scriptHash));
  // framework() は、渡した値の前に 'self' を足してページに書く
  const policy = Object.entries(pagePolicy('production', hashes))
    .map(([name, sources]) => `${name} 'self' ${sources.join(' ')}`)
    .join('; ');
  const runner = runnerPage(SITE_URL);
  const responses = new Map([
    [
      new URL(SITE_URL).href,
      {
        // 違反の報告を、本番の受け口（api.k8o.me）へ送らない
        headers: {
          ...securityHeaders('production'),
          'Reporting-Endpoints': '',
        },
        body: `<!doctype html><meta http-equiv="Content-Security-Policy" content="${escapeAttribute(policy)}">${body}`,
      },
    ],
    [
      new URL(SCRIPT_PATH, SITE_URL).href,
      {
        contentType: 'text/javascript; charset=utf-8',
        headers: DEMO_ASSETS_HEADERS,
        body: js,
      },
    ],
    [DEMO_RUNNER_URL, { headers: { ...runner.headers }, body: runner.html }],
  ]);
  const page = await browser.newPage();
  onTestFinished(() => page.close());
  const requested: string[] = [];
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    const response = responses.get(url);
    if (response === undefined) {
      requested.push(url);
      await route.abort();
      return;
    }
    await route.fulfill({
      // charset が無いと、橋渡しの script の日本語のコメントが化けて、CSP のハッシュに当たらない
      contentType: 'text/html; charset=utf-8',
      ...response,
    });
  });
  await page.goto(SITE_URL);
  return { page, frame: page.frameLocator('iframe'), requested };
};

const openDemo = async (
  source: { html: string; js: string },
  document: Run['document'] = toDocument(source.html),
): Promise<{ demo: FrameLocator; requested: string[] }> => {
  const srcdoc = await document;
  if (typeof srcdoc !== 'string') throw new TypeError('動かす文書が無い');
  const { frame, requested } = await openArticle({
    body: `<iframe sandbox="allow-scripts allow-forms" srcdoc="${escapeAttribute(srcdoc.replaceAll('https://k8o-demo-origin.invalid', new URL(SITE_URL).origin))}"></iframe>`,
    scripts: DOCUMENT_SCRIPTS,
    js: source.js,
  });
  return { demo: frame, requested };
};

// 書き換えた js を実行ページで動かす。received は、記事に届いた合図の種類
const openRunner = async (
  js: string,
): Promise<{
  demo: FrameLocator;
  requested: string[];
  received: () => Promise<string | undefined>;
}> => {
  vi.stubGlobal('location', { origin: SITE_URL });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const original = { html: '', css: '', js: '' };
  const { document } = prepareRun(
    { document: toDocument(original.html), js: original.js },
    { ...original, js },
  );
  const run = { type: 'k8o-runner:run', document: await document };
  const script = `const frame = document.querySelector('iframe');
addEventListener('message', ({ source, data }) => {
  if (source !== frame.contentWindow) return;
  document.body.dataset.received += data.type + ' ';
  if (data.type === 'k8o-runner:ready') source.postMessage(${JSON.stringify(run).replaceAll('<', String.raw`\u003c`)}, '*');
});`;
  const { page, frame, requested } = await openArticle({
    body: `<body data-received=""><iframe sandbox="allow-scripts allow-forms allow-same-origin" src="${DEMO_RUNNER_URL}"></iframe><script>${script}</script>`,
    scripts: [script],
  });
  return {
    demo: frame.frameLocator('iframe'),
    requested,
    received: () =>
      page.locator('body').evaluate(({ dataset }) => dataset['received']),
  };
};

describe('記事の CSP の下で動く例', () => {
  describe('正常系', () => {
    it('ほかのページへのリンクを押しても、フォームを送っても例は残り、# のリンクは文書の中で動く', async () => {
      const { demo } = await openDemo({
        html: [
          '<a href="/about">ほかのページ</a>',
          '<form action="/about"><button>送る</button></form>',
          '<a href="#bottom">下へ</a>',
          '<p id="bottom">下</p>',
        ].join('\n'),
        js: '',
      });
      await demo.getByRole('link', { name: 'ほかのページ' }).click();
      await demo.getByRole('button', { name: '送る' }).click();
      await demo.getByRole('link', { name: '下へ' }).click();

      await expect
        .poll(() => demo.locator('body').evaluate(() => location.href))
        .toBe('about:srcdoc#bottom');
    });

    it('例の js が自分で扱うリンクとフォームには、先に手を出さない', async () => {
      const { demo } = await openDemo({
        html: '<a href="/about">ほかのページ</a><form><button>送る</button></form>',
        js: `
          const handle = (event) => {
            document.body.dataset[event.type] = event.defaultPrevented;
            event.preventDefault();
          };
          document.querySelector('a').addEventListener('click', handle);
          document.querySelector('form').addEventListener('submit', handle);
        `,
      });
      await demo.getByRole('link', { name: 'ほかのページ' }).click();
      await demo.getByRole('button', { name: '送る' }).click();

      await expect
        .poll(() =>
          demo
            .locator('body')
            .evaluate(({ dataset }) => Object.entries(dataset)),
        )
        .toStrictEqual([
          ['click', 'false'],
          ['submit', 'false'],
        ]);
    });
  });

  describe('異常系', () => {
    it('書き換えた js は、実行ページの中で origin を持たずに動き、外へ要求を出せない', async () => {
      const { demo, requested } = await openRunner(
        'new Image().src = "https://evil.example/a.png"; document.body.dataset.origin = self.origin;',
      );

      await expect
        .poll(() =>
          demo.locator('body').evaluate(({ dataset }) => dataset['origin']),
        )
        .toBe('null');
      expect(requested).toStrictEqual([]);
    });

    it('書き換えた js から読めるサイトのファイルは、/demos/ の下だけ', async () => {
      const { requested } = await openRunner(
        `for (const path of ['/reading-list/feed?a', '/demos/../icon.png?a', '/demos/a.png']) {
          new Image().src = path;
        }`,
      );

      await expect
        .poll(() => requested)
        .toStrictEqual(['https://k8o.me/demos/a.png']);
    });

    // 移ったあとも処理が続くと、Chromium は、例が送った返事を実行ページに渡す前に、枠の文書を替える
    it.each(['https://evil.example/', 'about:blank'])(
      '書き換えた js が最初の処理で %s へ移ろうとしても、外へ要求は出ず、動いたことは記事に届く',
      async (url) => {
        const { requested, received } = await openRunner(
          `location.href = "${url}";
          const end = performance.now() + 100;
          while (performance.now() < end);`,
        );

        await expect.poll(received).toContain('k8o-demo:ready');
        expect(requested).toStrictEqual([]);
      },
    );

    it.each([
      ['終わらなくても', 'while (true) {}'],
      [
        '要素を足し続けても',
        "while (true) document.body.append(document.createElement('li'));",
      ],
    ])(
      '書き換えた js が%s、止めて、そのことを記事に1回だけ知らせる',
      async (_, js) => {
        const { received } = await openRunner(js);

        // 高さは、js のあとに動く橋渡しが知らせる
        await expect
          .poll(received, { timeout: 4000 })
          .toContain('k8o-demo:height');
        expect((await received())?.match(/k8o-demo:error/gu)).toHaveLength(1);
      },
    );

    it('html の欄に書いた script は、記事の js のファイルを読むものでも動かず、外へ要求も出ない', async () => {
      const original = {
        html: '',
        js: 'document.body.dataset.ran = Number(document.body.dataset.ran ?? 0) + 1;',
      };
      const html = `<img src="https://evil.example/a.png"><script type="module" src="${new URL(SCRIPT_PATH, SITE_URL).href}"></script>`;
      const { document } = prepareRun(
        { document: toDocument(original.html), js: original.js },
        { ...original, html, css: '' },
      );
      const { demo, requested } = await openDemo(original, document);

      await expect
        .poll(() =>
          demo.locator('body').evaluate(({ dataset }) => dataset['ran']),
        )
        .toBe('1');
      expect(requested).toStrictEqual([]);
    });
  });
});
