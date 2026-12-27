import { scriptHash } from '@k8ordo/framework/vite';
import { buildDemoDocument, demoScripts } from '@repo/demo-sandbox/document';
import { runnerPage } from '@repo/demo-sandbox/runner-page';
import { chromium } from 'playwright';
import type { Browser, FrameLocator } from 'playwright';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
} from 'vitest';

import { DEMO_RUNNER_URL } from '@/shared/demo/demo-runner-url';
import { SITE_URL } from '@/shared/site/site-url';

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

const toDocument = (source: { html: string; js: string }): string =>
  buildDemoDocument({ name: 'demo', styles: [], css: '', ...source });

// 本番の CSP を付けた記事のページと、実行ページを、本番の名前のまま返して開く。requested は、そのほかへの要求
const openArticle = async ({
  body,
  scripts,
}: {
  body: string;
  scripts: readonly string[];
}): Promise<{ frame: FrameLocator; requested: string[] }> => {
  const hashes = await Promise.all(scripts.map(scriptHash));
  const policy = Object.entries(pagePolicy('production', hashes))
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
  const runner = runnerPage(SITE_URL);
  const responses = new Map([
    [
      SITE_URL,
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
      new URL(DEMO_RUNNER_URL).origin,
      { headers: { ...runner.headers }, body: runner.html },
    ],
  ]);
  const page = await browser.newPage();
  onTestFinished(() => page.close());
  const requested: string[] = [];
  await page.route('**/*', async (route) => {
    const { origin } = new URL(route.request().url());
    const response = responses.get(origin);
    if (response === undefined) {
      requested.push(origin);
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
  return { frame: page.frameLocator('iframe'), requested };
};

const openDemo = async (source: {
  html: string;
  js: string;
}): Promise<{ demo: FrameLocator; requested: string[] }> => {
  const { frame, requested } = await openArticle({
    body: `<iframe sandbox="allow-scripts allow-forms" srcdoc="${escapeAttribute(toDocument(source))}"></iframe>`,
    scripts: demoScripts(source.js),
  });
  return { demo: frame, requested };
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
    it('実行ページへ送った js は、origin を持たずに動き、外へ要求を出せない', async () => {
      const demo = toDocument({
        html: '',
        js: 'new Image().src = "https://evil.example/a.png"; document.body.dataset.origin = self.origin;',
      });
      const script = `const frame = document.querySelector('iframe');
addEventListener('message', ({ source, data }) => {
  if (source !== frame.contentWindow || data.type !== 'k8o-runner:ready') return;
  source.postMessage({ type: 'k8o-runner:run', document: ${JSON.stringify(demo).replaceAll('<', String.raw`\u003c`)} }, '*');
});`;
      const { frame, requested } = await openArticle({
        body: `<iframe sandbox="allow-scripts allow-forms allow-same-origin" src="${DEMO_RUNNER_URL}"></iframe><script>${script}</script>`,
        scripts: [script],
      });

      await expect
        .poll(() =>
          frame
            .frameLocator('iframe')
            .locator('body')
            .evaluate(({ dataset }) => dataset['origin']),
        )
        .toBe('null');
      expect(requested).toStrictEqual([]);
    });

    it('html の欄に書いた script は動かず、記事に書いた js だけが動く', async () => {
      const { demo, requested } = await openDemo({
        html: '<img src="https://evil.example/a.png"><script>document.body.dataset.html = "ran"</script>',
        js: 'document.body.dataset.js = "ran";',
      });

      await expect
        .poll(() =>
          demo.locator('body').evaluate(({ dataset }) => Object.keys(dataset)),
        )
        .toStrictEqual(['js']);
      expect(requested).toStrictEqual([]);
    });
  });
});
