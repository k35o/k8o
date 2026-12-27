import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findUrls } from './find-urls';

beforeEach(() => {
  vi.stubGlobal('location', new URL('https://k8o.example/blog/a'));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('findUrls', () => {
  describe('正常系', () => {
    it.each([
      ['css の url()', 'a { background: url("https://a.example/b.png") }'],
      [
        'css の括弧だけの url()',
        'a { background: url(https://a.example/b.png) }',
      ],
      ['css の @import', "@import 'https://a.example/b.png';"],
      ['html の属性', '<img src="https://a.example/b.png">'],
      ['js の文字列', 'image.src = `https://a.example/b.png`;'],
    ])('%s に書いた URL を返す', (_name, code) => {
      expect(findUrls(code)).toContain('https://a.example/b.png');
    });

    it('/ で始まる URL は、サイトの URL に直して返す', () => {
      expect(findUrls("fetch('/b.json')")).toContain(
        'https://k8o.example/b.json',
      );
    });
  });

  describe('エッジケース', () => {
    it('引用符の中の URL は、空白や括弧で切らない', () => {
      const urls = findUrls(
        'a { background: url("https://a.example/b (1).png") }',
      );

      expect(urls).toContain('https://a.example/b%20(1).png');
      expect(urls).not.toContain('https://a.example/b');
    });

    it('打ちかけで閉じていない引用符は、行の終わりまで読む', () => {
      expect(findUrls("@import 'https://a.example/b c\na {}")).toContain(
        'https://a.example/b%20c',
      );
    });

    it('http: の URL は、そのままと https: の両方で返す', () => {
      const urls = findUrls("@import 'http://a.example/b';");

      expect(urls).toContain('http://a.example/b');
      expect(urls).toContain('https://a.example/b');
    });

    it.each([
      ['https://a.example', 'https://a.example/'],
      ['https://A.example/絵.png', 'https://a.example/%E7%B5%B5.png'],
      ['https://a.example/b.svg#c', 'https://a.example/b.svg'],
    ])('%s は、知らせに載る %s で返す', (written, what) => {
      expect(findUrls(`a { background: url(${written}) }`)).toContain(what);
    });

    it('1字ずつ打った途中の URL は返さない', () => {
      expect(findUrls("@import 'https://a.example/bc';")).not.toContain(
        'https://a.example/b',
      );
    });

    it.each([
      ['コメントにした', "/* @import 'https://a.example/b';\n */ p {}"],
      ['閉じていないコメントの', "/* @import 'https://a.example/b';\np {}"],
    ])('%s URL は返さない', (_, code) => {
      expect(findUrls(code)).not.toContain('https://a.example/b');
    });

    it('別のコードにある /* と */ のあいだは、コメントとみなさない', () => {
      expect(
        findUrls(
          '<input accept="image/*">',
          "@import 'https://a.example/b';\n/* 見出し */",
        ),
      ).toContain('https://a.example/b');
    });

    it('ファイルの名前だけの URL は、記事からの URL と、最上位からの URL の両方で返す', () => {
      const urls = findUrls("@import 'b.css';");

      expect(urls).toContain('https://k8o.example/blog/b.css');
      expect(urls).toContain('https://k8o.example/b.css');
    });

    it('data: の URL は種類だけを返し、js の data: とは見分ける', () => {
      expect(findUrls('a { background: url(data:,b) }')).toContain('data');
      expect(findUrls('({ data: 1 })')).not.toContain('data');
    });
  });
});
