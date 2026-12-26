import { describe, expect, it } from 'vitest';

import { buildDemoDocument } from './document.ts';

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
      const meta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://k8o-demo-origin.invalid blob:; media-src https://k8o-demo-origin.invalid; font-src https://k8o-demo-origin.invalid; base-uri 'none'; form-action 'none';">`;

      expect(document).toContain(`<head>\n<meta charset="utf-8">\n${meta}\n`);
      expect(document.indexOf(meta)).toBeLessThan(document.indexOf('<style'));
    });

    it('標準モードで描かれるよう、doctype から始める', () => {
      expect(buildDemoDocument(demo).startsWith('<!doctype html>')).toBe(true);
    });

    it('下地の後に例の CSS を置き、例の HTML と JS を body に置く', () => {
      const document = buildDemoDocument(demo);

      expect(document).toContain(
        `<style>\n${BASE}\n</style>\n<style>\n${demo.css}\n</style>`,
      );
      expect(document).toContain(
        `<body>\n${demo.html}\n<script type="module">\n${demo.js}\n</script>\n</body>`,
      );
    });

    it('検索に拾わせない', () => {
      expect(buildDemoDocument(demo)).toContain(
        '<meta name="robots" content="noindex">',
      );
    });
  });

  describe('異常系', () => {
    it('CSS や JS が style・script を閉じると投げる', () => {
      expect(() =>
        buildDemoDocument({ ...demo, css: 'p {} </STYLE>' }),
      ).toThrow(/style/u);
      expect(() =>
        buildDemoDocument({ ...demo, js: 'const s = "</script>";' }),
      ).toThrow(/script/u);
    });
  });

  describe('エッジケース', () => {
    it('JS の無い例（HTML と CSS だけ）には例の script を置かない', () => {
      const document = buildDemoDocument({ ...demo, js: '' });

      expect(document.slice(document.indexOf('<body>'))).not.toContain(
        '<script',
      );
    });
  });
});
