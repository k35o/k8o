import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import { buildDemoDocument } from './demo-document';

const stylesOf = (document: string): string[] =>
  Array.from(
    document.matchAll(/<style>\n(?<css>[\s\S]*?)\n<\/style>/gu),
    (match) => match.groups?.['css'] ?? '',
  );

const baseStyleOf = (document: string): string => {
  const [, base] = stylesOf(document);
  if (base === undefined) {
    throw new Error('下地の style が無い');
  }
  return base;
};

describe('buildDemoDocument', () => {
  const demo = {
    name: 'dots',
    html: '<ul class="dots"></ul>',
    css: '.dots { display: flex; }',
    script: 'console.log(1);',
  };

  describe('正常系', () => {
    it('下地の後に例の CSS を置き、例の HTML と JS を body に置く', () => {
      const document = buildDemoDocument(demo);

      expect(document.startsWith('<!doctype html>')).toBe(true);
      expect(document.indexOf('color-scheme: light dark')).toBeLessThan(
        document.indexOf(demo.css),
      );
      const body = document.slice(document.indexOf('<body>'));
      expect(body).toContain(demo.html);
      expect(body).toContain(
        `<script type="module">\n${demo.script}\n</script>`,
      );
    });

    it('srcdoc に入れても制限が効くよう、頭の初めに CSP の meta を置く', () => {
      const document = buildDemoDocument(demo);
      const meta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://k8o-demo-origin.invalid blob:; media-src https://k8o-demo-origin.invalid; font-src https://k8o-demo-origin.invalid; base-uri 'none'; form-action 'none';">`;

      expect(document).toContain(`<head>\n<meta charset="utf-8">\n${meta}\n`);
      expect(document.indexOf(meta)).toBeLessThan(document.indexOf('<style'));
    });

    it('下地の前に @k8ordo/ui のトークンを、配られたファイルの文字のまま置く', () => {
      const tokens = readFileSync(
        createRequire(import.meta.url).resolve('@k8ordo/ui/tokens.css'),
        'utf8',
      );

      expect(stylesOf(buildDemoDocument(demo))).toStrictEqual([
        tokens,
        expect.stringContaining('color-scheme: light dark'),
        demo.css,
      ]);
    });

    it('下地の部品の規則は詳細度を 0 にし、例の CSS が書いた規則が勝つ', () => {
      const base = baseStyleOf(buildDemoDocument(demo)).replaceAll(
        /\/\*[\s\S]*?\*\//gu,
        '',
      );
      const selectors = Array.from(
        base.matchAll(/^\s*[^\s@{}][^{}]*(?=\{)/gmu),
        ([selector]) => selector.trim(),
      ).filter((selector) => ![':root', 'body'].includes(selector));

      expect(selectors.join('\n')).toMatch(/button/u);
      expect(selectors.join('\n')).toMatch(/textarea/u);
      for (const selector of selectors) {
        expect(selector).toMatch(/^:where\(.*\)$/su);
      }
    });

    it('検索に拾わせない', () => {
      expect(buildDemoDocument(demo)).toContain(
        '<meta name="robots" content="noindex">',
      );
    });
  });

  describe('異常系', () => {
    it('CSS や script が style・script を閉じると投げる', () => {
      expect(() =>
        buildDemoDocument({ ...demo, css: 'p {} </STYLE>' }),
      ).toThrow(/style/u);
      expect(() =>
        buildDemoDocument({ ...demo, script: 'const s = "</script>";' }),
      ).toThrow(/script/u);
    });
  });

  describe('エッジケース', () => {
    it('script の無い例（HTML と CSS だけ）には例の script を置かない', () => {
      const document = buildDemoDocument({ ...demo, script: '' });

      expect(document.slice(document.indexOf('<body>'))).not.toContain(
        '<script',
      );
    });
  });
});
