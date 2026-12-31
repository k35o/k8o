import { describe, expect, it } from 'vitest';

import { articleMarkdownHref } from '@/features/blog/ui/blog-layout/article-markdown-href';

import { securityHeaders } from './security-headers';
import { BEFORE_FILES, BEFORE_NOT_FOUND } from './vercel-routes';

const sources = [...BEFORE_FILES, ...BEFORE_NOT_FOUND].map(({ src }) => src);

type Answer = { readonly status: number; readonly file: string };

// Vercel が filesystem より前の規則を当てる順にたどり、最初に止まった規則の答えを返す。
// 止まらなければ、その URL の名前のファイルを探しに行く。check の書き換えは行き先のファイルがある場合を見る
const answerOf = (path: string, accept = 'text/html'): Answer => {
  for (const route of BEFORE_FILES) {
    const match = new RegExp(route.src, route.caseSensitive ? 'u' : 'iu').exec(
      path,
    );
    if (match === null || route.continue === true) continue;
    const accepted = (route.has ?? []).every(
      ({ key, value = '' }) =>
        key === 'accept' && new RegExp(value, 'u').test(accept),
    );
    if (!accepted) continue;
    if (route.dest !== undefined) {
      return {
        status: route.status ?? 200,
        file: route.dest.replaceAll(
          /\$(\d)/gu,
          (_, n: string) => match[Number(n)] ?? '',
        ),
      };
    }
  }
  return { status: 200, file: path };
};

// framework() の headers は vercel() がどの規則よりも前に書く。Vercel は当たる continue の規則の頭を
// 順に重ね、同じ名前の頭は後の規則の値で置き換える
const headersOf = (path: string): Readonly<Record<string, string>> => {
  const headers: Record<string, string> = { ...securityHeaders('production') };
  for (const route of BEFORE_FILES) {
    const matches = new RegExp(
      route.src,
      route.caseSensitive ? 'u' : 'iu',
    ).test(path);
    if (matches && route.continue === true && route.headers !== undefined) {
      Object.assign(headers, route.headers);
    }
  }
  return headers;
};

describe('vercel() の規則', () => {
  describe('正常系', () => {
    it.each(sources)(
      '%s は、Vercel が当てるパスの全体を ^ から $ まで書く',
      (src) => {
        expect(src).toMatch(/^\^\/.*\$$/u);
      },
    );

    it.each(['/index.md', '/not-found.md'])(
      '%s を名前で開くと、markdown の 404 で答える',
      (path) => {
        expect(answerOf(path)).toStrictEqual({
          status: 404,
          file: '/not-found.md',
        });
      },
    );

    it('記事の「Markdownをコピー」が取る URL は、記事の markdown を 200 で返す', () => {
      expect(answerOf(articleMarkdownHref('abs-sign'), '*/*')).toStrictEqual({
        status: 200,
        file: '/blog/abs-sign/article.md',
      });
    });

    it('記事の .md の URL は、記事の markdown に書き換える', () => {
      expect(answerOf('/blog/abs-sign.md')).toStrictEqual({
        status: 200,
        file: '/blog/abs-sign/article.md',
      });
    });

    it('markdown を求める記事の URL は、記事の markdown に書き換える', () => {
      expect(answerOf('/blog/abs-sign', 'text/markdown')).toStrictEqual({
        status: 200,
        file: '/blog/abs-sign/article.md',
      });
    });

    it('markdown を求める / は、トップの markdown に書き換える', () => {
      expect(answerOf('/', 'text/markdown')).toStrictEqual({
        status: 200,
        file: '/index.md',
      });
    });

    it('外のサイトの文字列を載せるフィードは、ページの CSP に代えて何も読ませない CSP で返す', () => {
      expect(headersOf('/reading-list/feed')['Content-Security-Policy']).toBe(
        "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; report-to csp-endpoint",
      );
      expect(headersOf('/reading-list')['Content-Security-Policy']).toContain(
        "script-src 'self'",
      );
    });

    it.each([
      ['/demos/async-clipboard/mint.png', '*'],
      ['/blog/abs-sign/demos/dots/script.js', '*'],
      ['/blog/abs-sign/demos/dots/document.txt', undefined],
      ['/icon.png', undefined],
    ])(
      '例だけが使うファイルに限り、origin を持たない例が CORS で読めるように返す（%s は %s）',
      (path, origin) => {
        expect(headersOf(path)['Access-Control-Allow-Origin']).toBe(origin);
      },
    );

    it('記事の動く例の文書は、ページと同じ CSP で返す（埋め込ませない）', () => {
      expect(
        headersOf('/blog/abs-sign/demos/dots/document.txt')[
          'Content-Security-Policy'
        ],
      ).toContain("frame-ancestors 'none'");
    });

    it.each(['/index.rsc', '/blog/index.rsc', '/blog/abs-sign/index.rsc'])(
      'router が読む %s は、そのままファイルを探す',
      (path) => {
        expect(answerOf(path)).toStrictEqual({ status: 200, file: path });
      },
    );
  });
});
