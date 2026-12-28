import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { EDIT_BRIDGE_SCRIPT } from './bridge.ts';
import { joinDocument, splitDocument } from './document-parts.ts';
import { buildDemoDocument, demoScripts } from './document.ts';
import { readDemoSource } from './source.ts';

const BASE = ':root { color-scheme: light dark; }';

const demo = {
  name: 'dots',
  styles: [BASE],
  html: '<ul class="dots"></ul>',
  css: '.dots { display: flex; }',
  js: 'console.log(1);',
};

describe('buildDemoDocument', () => {
  describe('正常系', () => {
    it('srcdoc に入れても制限が効くよう、頭の初めに CSP の meta を置く', () => {
      const document = buildDemoDocument(demo);
      const policy = [
        "default-src 'none';",
        "script-src 'unsafe-inline';",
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

    it('下地の後に例の CSS と JS を置き、body には例の HTML だけを置く', () => {
      const document = buildDemoDocument(demo);
      const example = document.indexOf('<style data-example>');

      expect(document.slice(0, example)).toContain(
        `<style>\n${BASE}\n</style>\n`,
      );
      expect(document.slice(example)).toBe(
        [
          `<style data-example>\n${demo.css}\n</style>`,
          `<script type="module" data-example>\n${demo.js}\n</script>`,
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
    it('CSS や JS に閉じタグや <!-- を書いても、例の文書の style と script の終わる所は変わらない', () => {
      const document = buildDemoDocument({
        ...demo,
        css: '/* </style></STYLE ></style/ */',
        js: 'const s = "</script></SCRIPT ></script/<!--<!--";',
      });

      expect(document).toContain(
        String.raw`/* <\/style><\/STYLE ><\/style/ */`,
      );
      expect(document).toContain(
        String.raw`const s = "<\/script><\/SCRIPT ><\/script/<!-\x2D<!-\x2D";`,
      );
    });

    it('JS の <!-- を替えても、正規表現の後読みの意味を変えない', () => {
      const js = String.raw`'--color color'.replace(/(?<!--)\bcolor/u, 'x')`;

      expect(
        runInNewContext(readDemoSource(buildDemoDocument({ ...demo, js })).js),
      ).toBe('--color x');
    });
  });
});

describe('demoScripts', () => {
  describe('正常系', () => {
    it.each(['console.log(1);', 'const s = "</script><!--";', ''])(
      'js が %j の文書に書いた inline の script の中身を、並びもそのまま返す',
      (js) => {
        const document = buildDemoDocument({ ...demo, js });

        expect(
          document
            .split('<script')
            .slice(1)
            .map((rest) =>
              rest.slice(rest.indexOf('>') + 1, rest.indexOf('</script>')),
            ),
        ).toStrictEqual(demoScripts(js));
      },
    );

    it('2枚の橋渡しは、開いたままの古いタブの CSP が許している字のまま変えない', () => {
      expect(
        demoScripts('').map((script) =>
          createHash('sha256').update(script).digest('base64'),
        ),
      ).toStrictEqual(
        expect.arrayContaining([
          'yIm/OqQgIZTalBkDTik5S3OWOsYxccLFRgdZKOMzQUE=',
          'MmHWWN9d4jG+c5gMB9YJrVax3upDaiVJzY6qqkqqkDM=',
        ]),
      );
    });
  });
});

describe('readDemoSource', () => {
  describe('正常系', () => {
    it('例の文書から、書いたコードをそのまま取り出す', () => {
      const { html, css, js } = demo;

      expect(readDemoSource(buildDemoDocument(demo))).toStrictEqual({
        html,
        css,
        js,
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
        '例の JS に印の無い文書',
        buildDemoDocument(demo).replace(
          '<script type="module" data-example>',
          '<script type="module">',
        ),
      ],
      [
        '例の CSS の終わりが読めない文書',
        buildDemoDocument(demo).replace(`${demo.css}\n`, demo.css),
      ],
      [
        '例の JS の終わりが読めない文書',
        buildDemoDocument(demo).replace(`${demo.js}\n`, demo.js),
      ],
      ['終わりの欠けた文書', buildDemoDocument(demo).slice(0, -1)],
    ])('%sは投げる', (_, document) => {
      expect(() => readDemoSource(document)).toThrow(/切り分けられない/u);
    });
  });

  describe('エッジケース', () => {
    it.each([
      { what: '空のコード', written: { html: '', css: '', js: '' } },
      {
        what: '文書の区切りと同じ字',
        written: {
          html: '<style data-example>\n</style>\n<script type="module" data-example>\n</script>\n</head>\n<body>\n</body>\n</html>\n',
          css: '/*\n<script type="module" data-example>\n</script>\n</head>\n<body>\n*/',
          js: '/*\n<style data-example>\n</style>\n</head>\n<body>\n*/',
        },
      },
      {
        what: '置き換えの印に見える字',
        written: { html: '$&', css: '/* $1 */', js: "'$`'" },
      },
      {
        what: '書くときに替わる字',
        written: {
          html: '<!-- </style></script> -->',
          css: '/* </style></STYLE> */',
          js: 'const s = "</script></SCRIPT><!--";',
        },
        read: {
          html: '<!-- </style></script> -->',
          css: String.raw`/* <\/style><\/STYLE> */`,
          js: String.raw`const s = "<\/script><\/SCRIPT><!-\x2D";`,
        },
      },
    ])(
      '$what を読んで書き直しても、同じ文書になる',
      ({ written, read = written }) => {
        const document = buildDemoDocument({ ...demo, ...written });

        expect(readDemoSource(document)).toStrictEqual(read);
        expect(joinDocument(splitDocument(document))).toBe(document);
      },
    );
  });
});
