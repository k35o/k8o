import { describe, expect, it } from 'vitest';

import { parsePdfDeck } from './deck.ts';

const link = {
  href: 'https://k8o.me/blog',
  left: 0.1,
  top: 0.2,
  width: 0.3,
  height: 0.05,
};

const deck = (page: Record<string, unknown> = {}) => ({
  pages: [
    {
      width: 1920,
      height: 1080,
      blocks: [
        {
          tag: 'h1',
          lines: [
            { text: '表紙', left: 0.1, top: 0.2, width: 0.3, height: 0.05 },
          ],
        },
        { tag: 'img', alt: '会社の紹介' },
      ],
      notes: '',
      links: [link],
      ...page,
    },
  ],
});

const hrefOf = (href: string) =>
  parsePdfDeck(deck({ links: [{ ...link, href }] })).pages[0]?.links[0]?.href;

describe('parsePdfDeck', () => {
  describe('正常系', () => {
    it('マニフェストをそのまま返す', () => {
      expect(parsePdfDeck(deck())).toStrictEqual(deck());
    });

    it('文字もリンクも無いページと、説明の無い画像を通す', () => {
      const bare = deck({ blocks: [{ tag: 'img', alt: '' }], links: [] });

      expect(parsePdfDeck(bare)).toStrictEqual(bare);
    });
  });

  describe('エッジケース', () => {
    it('Google の転送を通るリンクは、行き先を直に指す', () => {
      expect(
        hrefOf(
          'https://www.google.com/url?q=https://example.com/a?b%3Dc&sa=D&source=editors&ust=1&usg=x',
        ),
      ).toBe('https://example.com/a?b=c');
    });

    it('転送の行き先が http(s) でなければ、ほどかない', () => {
      const href = 'https://www.google.com/url?q=javascript:alert(1)&sa=D';

      expect(hrefOf(href)).toBe(href);
    });

    it('転送でない google.com のページは変えない', () => {
      const href = 'https://www.google.com/search?q=https://example.com/';

      expect(hrefOf(href)).toBe(href);
    });
  });

  describe('異常系', () => {
    it('http(s) でないリンクは通さない', () => {
      expect(() =>
        parsePdfDeck(
          deck({ links: [{ ...link, href: 'mailto:k8o@example.com' }] }),
        ),
      ).toThrow('"href"');
    });

    it('ページの外にはみ出す位置のリンクは通さない', () => {
      expect(() =>
        parsePdfDeck(deck({ links: [{ ...link, left: 1.2 }] })),
      ).toThrow('"left"');
    });

    it('見出しと段落と画像でない文字のまとまりは通さない', () => {
      expect(() =>
        parsePdfDeck(deck({ blocks: [{ tag: 'script', lines: [] }] })),
      ).toThrow('"blocks"');
    });

    it.each([
      ['blocks', undefined],
      ['blocks', null],
      ['notes', undefined],
      ['notes', null],
      ['links', undefined],
      ['links', null],
    ])('%s が %s のページは、空のページとして通さない', (key, value) => {
      expect(() => parsePdfDeck(deck({ [key]: value }))).toThrow(`"${key}"`);
    });

    it.each([
      ['alt', { tag: 'img' }],
      ['lines', { tag: 'p' }],
    ])('%s の無い画像や段落は、空のものとして通さない', (key, block) => {
      expect(() => parsePdfDeck(deck({ blocks: [block] }))).toThrow(`"${key}"`);
    });

    it('寸法が正の整数でないページは通さない', () => {
      expect(() => parsePdfDeck(deck({ width: 1920.5 }))).toThrow('"width"');
      expect(() => parsePdfDeck(deck({ height: 0 }))).toThrow('"height"');
    });

    it('ページが無いデッキは通さない', () => {
      expect(() => parsePdfDeck({ ...deck(), pages: [] })).toThrow('"pages"');
    });
  });
});
