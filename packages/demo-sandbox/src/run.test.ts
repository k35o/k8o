import { describe, expect, it } from 'vitest';

import { buildDemoDocument } from './document.ts';
import { prepareRun } from './run.ts';

const source = { html: '<p>前</p>', css: 'p {}', js: 'original();' };
const build = (edited: typeof source): string =>
  buildDemoDocument({ name: 'demo', styles: ['body {}'], ...edited });

describe('prepareRun', () => {
  describe('正常系', () => {
    it('書き換えた html と css を入れ、js と下地は元のまま残す', () => {
      const edited = { html: '<p>後</p>', css: 'p {\n  margin: 0;\n}' };

      expect(prepareRun(build(source), edited).document).toBe(
        build({ ...source, ...edited }),
      );
    });

    it('scriptLine は、js の1行目が文書の何行目に入ったかを指す', () => {
      const { document, scriptLine } = prepareRun(build(source), {
        html: source.html,
        css: 'p {\n  margin: 0;\n}',
      });

      expect(document.split('\n')[scriptLine]).toBe('original();');
    });
  });

  describe('エッジケース', () => {
    it('書き換えた css に </style> を書いても、css の終わる所は変わらない', () => {
      const css = '/* </style> */';

      expect(
        prepareRun(build(source), { html: source.html, css }).document,
      ).toBe(build({ ...source, css }));
    });
  });
});
