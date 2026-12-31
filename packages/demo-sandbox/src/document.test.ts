import { createHash } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { joinDocument, splitDocument } from './document-parts.ts';
import { buildDemoDocument, DOCUMENT_SCRIPTS } from './document.ts';
import { readDemoSource } from './host/source.ts';
import { EDIT_BRIDGE_SCRIPT } from './in-demo/bridge.ts';

const BASE = ':root { color-scheme: light dark; }';

const demo = {
  name: 'dots',
  styles: [BASE],
  html: '<ul class="dots"></ul>',
  css: '.dots { display: flex; }',
  scriptPath: '/blog/a/demos/dots/script.js',
};
const SCRIPT =
  '<script type="module" src="https://k8o-demo-origin.invalid/blog/a/demos/dots/script.js"></script>';

beforeEach(() => {
  vi.stubGlobal('location', { origin: 'https://k8o.example' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buildDemoDocument', () => {
  describe('正常系', () => {
    it('srcdoc に入れても制限が効くよう、頭の初めに CSP の meta を置く', () => {
      const document = buildDemoDocument(demo);
      const policy = [
        "default-src 'none';",
        "script-src 'unsafe-inline' https://k8o-demo-origin.invalid/blog/a/demos/dots/script.js;",
        "worker-src 'none';",
        "style-src 'unsafe-inline';",
        'img-src https://k8o-demo-origin.invalid/demos/ blob:;',
        'media-src https://k8o-demo-origin.invalid/demos/;',
        'font-src https://k8o-demo-origin.invalid/demos/;',
        "base-uri 'none';",
        "form-action 'none';",
      ].join(' ');
      const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;

      expect(document).toContain(`<head>\n<meta charset="utf-8">\n${meta}\n`);
      expect(document.indexOf(meta)).toBeLessThan(document.indexOf('<style'));
    });

    it('doctype から始める', () => {
      expect(buildDemoDocument(demo).startsWith('<!doctype html>')).toBe(true);
    });

    it('下地の後に例の CSS と、js を読む script を置き、body には例の HTML だけを置く', () => {
      const document = buildDemoDocument(demo);
      const example = document.indexOf('<style data-example>');

      expect(document.slice(0, example)).toContain(
        `<style>\n${BASE}\n</style>\n`,
      );
      expect(document.slice(example)).toBe(
        [
          `<style data-example>\n${demo.css}\n</style>`,
          SCRIPT,
          '</head>',
          `<body>\n${demo.html}\n</body>`,
          '</html>\n',
        ].join('\n'),
      );
    });

    it('読み込みの途中に起きたことも拾えるよう、編集用の橋渡しは module にせず、例のコードより先に置く', () => {
      const document = buildDemoDocument(demo);

      expect(
        document.slice(0, document.indexOf('<style data-example>')),
      ).toContain(`<script>\n${EDIT_BRIDGE_SCRIPT}\n</script>`);
    });

    it('検索に拾わせない', () => {
      expect(buildDemoDocument(demo)).toContain(
        '<meta name="robots" content="noindex">',
      );
    });
  });

  describe('エッジケース', () => {
    it('CSS に閉じタグを書いても、例の文書の style の終わる所は変わらない', () => {
      const document = buildDemoDocument({
        ...demo,
        css: '/* </style></STYLE ></style/ */',
      });

      expect(document).toContain(
        String.raw`/* <\/style><\/STYLE ><\/style/ */`,
      );
    });

    it('js の無い例は、script のファイルを読まず、CSP でも許さない', () => {
      const document = buildDemoDocument({ ...demo, scriptPath: undefined });

      expect(document).not.toContain('<script type="module" src=');
      expect(document).toContain("script-src 'unsafe-inline';");
    });
  });
});

describe('DOCUMENT_SCRIPTS', () => {
  describe('正常系', () => {
    it('文書に書いた inline の script の中身を、並びもそのまま持つ', () => {
      expect(
        buildDemoDocument(demo)
          .split('<script')
          .slice(1)
          .map((rest) =>
            rest.slice(rest.indexOf('>') + 1, rest.indexOf('</script>')),
          )
          .filter((script) => script !== ''),
      ).toStrictEqual(DOCUMENT_SCRIPTS);
    });

    it('2枚の橋渡しは、開いたままの古いタブの CSP が許している字のまま変えない', () => {
      expect(
        DOCUMENT_SCRIPTS.map((script) =>
          createHash('sha256').update(script).digest('base64'),
        ),
      ).toStrictEqual([
        'yIm/OqQgIZTalBkDTik5S3OWOsYxccLFRgdZKOMzQUE=',
        'MmHWWN9d4jG+c5gMB9YJrVax3upDaiVJzY6qqkqqkDM=',
      ]);
    });
  });
});

describe('readDemoSource', () => {
  describe('正常系', () => {
    it('例の文書から、書いた html と css をそのまま、js の URL を埋め込む側の origin で取り出す', () => {
      const { html, css, scriptPath } = demo;

      expect(readDemoSource(buildDemoDocument(demo))).toStrictEqual({
        html,
        css,
        scriptUrl: `https://k8o.example${scriptPath}`,
      });
    });
  });

  describe('異常系', () => {
    it.each([
      ['別の文書', '<!doctype html><p>別の文書</p>'],
      [
        '例の CSS に印の無い文書',
        buildDemoDocument(demo).replace('<style data-example>', '<style>'),
      ],
      [
        '例の CSS の終わりが読めない文書',
        buildDemoDocument(demo).replace(`${demo.css}\n`, demo.css),
      ],
      [
        'body の始まりが読めない文書',
        buildDemoDocument(demo).replace('<body>', '<body class="a">'),
      ],
      ['終わりの欠けた文書', buildDemoDocument(demo).slice(0, -1)],
    ])('%sは投げる', (_, document) => {
      expect(() => readDemoSource(document)).toThrow(/切り分けられない/u);
    });
  });

  describe('エッジケース', () => {
    it('js の無い例は、js の URL を返さない', () => {
      const document = buildDemoDocument({ ...demo, scriptPath: undefined });

      expect(readDemoSource(document).scriptUrl).toBeUndefined();
    });

    it.each([
      { what: '空のコード', written: { html: '', css: '' } },
      {
        what: '文書の区切りと同じ字',
        written: {
          html: '<style data-example>\n</style>\n<script type="module" src="a.js"></script>\n</head>\n<body>\n</body>\n</html>\n',
          css: '/*\n<script type="module" src="a.js"></script>\n</head>\n<body>\n*/',
        },
      },
      {
        what: '置き換えの印に見える字',
        written: { html: '$&', css: '/* $1 */' },
      },
      {
        what: '書くときに替わる字',
        written: {
          html: '<!-- </style></script> -->',
          css: '/* </style></STYLE> */',
        },
        read: {
          html: '<!-- </style></script> -->',
          css: String.raw`/* <\/style><\/STYLE> */`,
        },
      },
    ])(
      '$what を読んで書き直しても、同じ文書になる',
      ({ written, read = written }) => {
        const document = buildDemoDocument({ ...demo, ...written });

        expect(readDemoSource(document)).toMatchObject(read);
        expect(joinDocument(splitDocument(document))).toBe(document);
      },
    );
  });
});
