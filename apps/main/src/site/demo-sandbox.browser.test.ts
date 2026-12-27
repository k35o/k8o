import { scriptHash } from '@k8ordo/framework/vite';
import { buildDemoDocument, demoScripts } from '@repo/demo-sandbox/document';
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

// 本番の CSP を付けた記事のページに例を入れ、本番の名前のまま返して開く。requested は、そのほかへの要求
const openDemo = async ({
  html,
  js,
}: {
  html: string;
  js: string;
}): Promise<{ demo: FrameLocator; requested: string[] }> => {
  const hashes = await Promise.all(demoScripts(js).map(scriptHash));
  const policy = Object.entries(pagePolicy('production', hashes))
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
  const srcdoc = buildDemoDocument({
    name: 'demo',
    styles: [],
    html,
    css: '',
    js,
  });
  const page = await browser.newPage();
  onTestFinished(() => page.close());
  const requested: string[] = [];
  await page.route('**/*', async (route) => {
    const { origin } = new URL(route.request().url());
    if (origin !== SITE_URL) {
      requested.push(origin);
      await route.abort();
      return;
    }
    await route.fulfill({
      // charset が無いと、橋渡しの script の日本語のコメントが化けて、CSP のハッシュに当たらない
      contentType: 'text/html; charset=utf-8',
      // 違反の報告を、本番の受け口（api.k8o.me）へ送らない
      headers: { ...securityHeaders('production'), 'Reporting-Endpoints': '' },
      body: `<!doctype html><meta http-equiv="Content-Security-Policy" content="${escapeAttribute(policy)}"><iframe sandbox="allow-scripts allow-forms" srcdoc="${escapeAttribute(srcdoc)}"></iframe>`,
    });
  });
  await page.goto(SITE_URL);
  return { demo: page.frameLocator('iframe'), requested };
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
